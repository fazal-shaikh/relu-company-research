export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    applicantName,
    applicantEmail,
    companyName,
    companyWebsite,
    pdfBase64,
    discordBotToken,
    discordChannelId,
  } = req.body;

  // Extract numeric channel ID in case full URL is pasted
  let activeChannelId = (discordChannelId || '').trim();
  if (activeChannelId.includes('discord.com/channels/')) {
    const parts = activeChannelId.split('/');
    activeChannelId = parts.filter(Boolean).pop();
  }

  // Validate required parameters
  if (!applicantName || !applicantEmail) {
    return res.status(400).json({ error: 'Applicant Name and Email are required' });
  }
  if (!companyName || !companyWebsite) {
    return res.status(400).json({ error: 'Company Name and Website are required' });
  }
  if (!pdfBase64) {
    return res.status(400).json({ error: 'PDF report content is missing' });
  }
  if (!discordBotToken || !activeChannelId) {
    return res.status(400).json({ error: 'Discord Bot Token and Channel ID are missing' });
  }

  try {
    // Decode base64 PDF into a buffer
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    
    // Create native Blob from buffer
    const fileBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
    
    // Construct native FormData
    const formData = new FormData();
    
    // Discord API multipart expects 'files[0]' for attachments
    const safeCompanyName = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    formData.append('files[0]', fileBlob, `${safeCompanyName}_Research_Report.pdf`);
    
    // Discord multipart message text should be provided inside 'payload_json'
    const payload = {
      content: `**🚀 New AI Company Research Report Generated!**\n\n` +
               `**👨‍💻 Applicant Details:**\n` +
               `• **Name:** ${applicantName}\n` +
               `• **Email:** ${applicantEmail}\n\n` +
               `**🏢 Research Details:**\n` +
               `• **Company:** ${companyName}\n` +
               `• **Website:** ${companyWebsite}\n\n` +
               `*The generated PDF report has been attached below.*`
    };
    
    formData.append('payload_json', JSON.stringify(payload));

    console.log(`Sending report to Discord channel: ${activeChannelId}...`);

    const discordRes = await fetch(`https://discord.com/api/v10/channels/${activeChannelId}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bot ${discordBotToken.trim()}`,
        // Note: fetch will automatically set the Content-Type boundary header when FormData is supplied
      },
      body: formData,
    });

    if (!discordRes.ok) {
      const errText = await discordRes.text();
      console.error('Discord API response error:', errText);
      throw new Error(`Discord API error: ${discordRes.status} - ${errText}`);
    }

    const responseData = await discordRes.json();
    console.log('Successfully uploaded report to Discord!');

    return res.status(200).json({ success: true, message: 'Report successfully uploaded to Discord', data: responseData });

  } catch (err) {
    console.error('Discord API processing error:', err);
    return res.status(500).json({ error: err.message || 'Failed to upload report to Discord.' });
  }
}
