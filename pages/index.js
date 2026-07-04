import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';

export default function Home() {
  // Sidebar states
  const [sidebarTab, setSidebarTab] = useState('api'); // 'api' or 'discord'
  const [openRouterApiKey, setOpenRouterApiKey] = useState('');
  const [serperApiKey, setSerperApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('google/gemini-2.5-flash');
  const [customModel, setCustomModel] = useState('');
  const [discordBotToken, setDiscordBotToken] = useState('');
  const [discordChannelId, setDiscordChannelId] = useState('');
  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  
  // App UI states
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isResearching, setIsResearching] = useState(false);
  const [messages, setMessages] = useState([]);
  
  // Toast and status tracker states
  const [toast, setToast] = useState(null);
  const [currentCrawlStep, setCurrentCrawlStep] = useState(0);
  
  const loadingIntervalRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Load configuration from LocalStorage on mount
  useEffect(() => {
    setOpenRouterApiKey(localStorage.getItem('openRouterApiKey') || '');
    setSerperApiKey(localStorage.getItem('serperApiKey') || '');
    const savedModel = localStorage.getItem('selectedModel') || 'google/gemini-2.5-flash';
    setSelectedModel(savedModel);
    if (savedModel === 'custom') {
      setCustomModel(localStorage.getItem('customModel') || '');
    }
    setDiscordBotToken(localStorage.getItem('discordBotToken') || '');
    setDiscordChannelId(localStorage.getItem('discordChannelId') || '');
    setApplicantName(localStorage.getItem('applicantName') || '');
    setApplicantEmail(localStorage.getItem('applicantEmail') || '');

    // Welcome message is a hidden state helper to determine if research has run
    setMessages([]);
  }, []);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isResearching]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Save Config
  const handleSaveSettings = (e) => {
    if (e) e.preventDefault();
    localStorage.setItem('openRouterApiKey', openRouterApiKey);
    localStorage.setItem('serperApiKey', serperApiKey);
    localStorage.setItem('selectedModel', selectedModel);
    if (selectedModel === 'custom') {
      localStorage.setItem('customModel', customModel);
    }
    localStorage.setItem('discordBotToken', discordBotToken);
    localStorage.setItem('discordChannelId', discordChannelId);
    localStorage.setItem('applicantName', applicantName);
    localStorage.setItem('applicantEmail', applicantEmail);
    showToast('Configuration saved successfully!', 'success');
  };

  const handleSuggestionClick = (query) => {
    setInputValue(query);
  };

  // Client-Side PDF Generation (Matches Mockup Structure)
  const handleDownloadPdf = async (report) => {
    if (!report) return;
    try {
      showToast('Compiling PDF report...', 'info');
      
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      
      let currentY = 15;

      // Header top line
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('RELU CONSULTANCY | COMPANY RESEARCH REPORT', 14, currentY);

      // Space Title down to Y=28 to prevent merging with top header
      currentY = 28;

      // Company Title
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(28);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(report.companyName, 14, currentY);

      // Gold line accent bar placement
      currentY = 32;

      // Thick accent line (Gold-yellow from mockup)
      doc.setFillColor(234, 179, 8); // #eab308
      doc.rect(14, currentY, 182, 2.5, 'F');
      currentY += 14;

      // Helper for page break checks
      const checkPageBreak = (neededHeight) => {
        if (currentY + neededHeight > 280) {
          doc.addPage();
          currentY = 20;
        }
      };

      // SECTION: COMPANY INFORMATION
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(200, 150, 20); // Gold-brown accent title
      doc.text('COMPANY INFORMATION', 14, currentY);
      currentY += 6;

      // Info entries (spaced)
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      
      doc.text('Website', 14, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(59, 130, 246); // Blue link color
      doc.text(report.website, 50, currentY);
      currentY += 6;

      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(80, 80, 80);
      doc.text('Phone', 14, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(report.phone || 'Not publicly listed', 50, currentY);
      currentY += 6;

      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(80, 80, 80);
      doc.text('Address', 14, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      const addressLines = doc.splitTextToSize(report.address || 'Not publicly listed', 140);
      doc.text(addressLines, 50, currentY);
      currentY += (addressLines.length * 4) + 8;

      // SECTION: EXECUTIVE SUMMARY
      checkPageBreak(30);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(200, 150, 20);
      doc.text('EXECUTIVE SUMMARY', 14, currentY);
      currentY += 6;

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      const summaryLines = doc.splitTextToSize(report.summary, 182);
      doc.text(summaryLines, 14, currentY);
      currentY += (summaryLines.length * 4.5) + 12;

      // SECTION: PRODUCTS & SERVICES
      if (report.productsServices && report.productsServices.length > 0) {
        checkPageBreak(30);
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(200, 150, 20);
        doc.text('PRODUCTS & SERVICES', 14, currentY);
        currentY += 6;

        report.productsServices.forEach((prod) => {
          const itemText = `- ${prod.name}: ${prod.description}`;
          const itemLines = doc.splitTextToSize(itemText, 182);
          checkPageBreak(itemLines.length * 4.5 + 2);
          
          doc.setFont('Helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.text(itemLines, 14, currentY);
          currentY += (itemLines.length * 4.5) + 2;
        });
        currentY += 10;
      }

      // SECTION: AI-GENERATED PAIN POINTS
      if (report.painPoints && report.painPoints.length > 0) {
        checkPageBreak(30);
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(200, 150, 20);
        doc.text('AI-GENERATED PAIN POINTS', 14, currentY);
        currentY += 6;

        report.painPoints.forEach((point) => {
          const pointText = `- ${point}`;
          const pointLines = doc.splitTextToSize(pointText, 182);
          checkPageBreak(pointLines.length * 4.5 + 3);

          doc.setFont('Helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.text(pointLines, 14, currentY);
          currentY += (pointLines.length * 4.5) + 3;
        });
        currentY += 10;
      }

      // SECTION: COMPETITORS
      if (report.competitors && report.competitors.length > 0) {
        checkPageBreak(30);
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(200, 150, 20);
        doc.text('COMPETITORS', 14, currentY);
        currentY += 6;

        report.competitors.forEach((comp) => {
          checkPageBreak(6);
          doc.setFont('Helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.text(comp.name, 14, currentY);

          doc.setFont('Helvetica', 'normal');
          doc.setTextColor(59, 130, 246);
          doc.text(comp.website, 70, currentY);
          currentY += 6;
        });
      }

      const fileName = `${report.companyName.replace(/[^a-zA-Z0-9]/g, '_')}_Research_Report.pdf`;
      doc.save(fileName);
      showToast('PDF downloaded successfully!', 'success');
      return doc;
    } catch (err) {
      console.error(err);
      showToast('Failed to compile PDF report.', 'error');
      return null;
    }
  };

  // Discord API submission
  const handleSendToDiscord = async (report) => {
    if (!report) return;

    if (!applicantName || !applicantEmail) {
      showToast('Please set Applicant Details in the Discord tab in sidebar.', 'warning');
      setSidebarTab('discord');
      setIsSidebarOpen(true);
      return;
    }
    if (!discordBotToken || !discordChannelId) {
      showToast('Please set Discord Bot Token and Channel ID in the Discord tab.', 'warning');
      setSidebarTab('discord');
      setIsSidebarOpen(true);
      return;
    }

    try {
      showToast('Uploading report to Discord Bot...', 'info');

      // Generate base64 PDF
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      
      let currentY = 15;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('RELU CONSULTANCY | COMPANY RESEARCH REPORT', 14, currentY);

      // Space Title down to Y=28 to prevent merging with top header
      currentY = 28;

      doc.setFontSize(28);
      doc.setTextColor(15, 23, 42);
      doc.text(report.companyName, 14, currentY);

      // Gold line accent bar placement
      currentY = 32;

      doc.setFillColor(234, 179, 8);
      doc.rect(14, currentY, 182, 2.5, 'F');
      currentY += 14;

      doc.setFontSize(10);
      doc.setTextColor(200, 150, 20);
      doc.text('COMPANY INFORMATION', 14, currentY);
      currentY += 6;

      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      doc.text('Website', 14, currentY);
      doc.setTextColor(59, 130, 246);
      doc.text(report.website, 50, currentY);
      currentY += 6;

      doc.setTextColor(80, 80, 80);
      doc.text('Phone', 14, currentY);
      doc.setTextColor(15, 23, 42);
      doc.text(report.phone || 'Not publicly listed', 50, currentY);
      currentY += 6;

      doc.setTextColor(80, 80, 80);
      doc.text('Address', 14, currentY);
      doc.setTextColor(15, 23, 42);
      const addressLines = doc.splitTextToSize(report.address || 'Not publicly listed', 140);
      doc.text(addressLines, 50, currentY);
      currentY += (addressLines.length * 4) + 8;

      doc.setFontSize(10);
      doc.setTextColor(200, 150, 20);
      doc.text('EXECUTIVE SUMMARY', 14, currentY);
      currentY += 6;
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      const summaryLines = doc.splitTextToSize(report.summary, 182);
      doc.text(summaryLines, 14, currentY);
      currentY += (summaryLines.length * 4.5) + 12;

      if (report.productsServices && report.productsServices.length > 0) {
        doc.setFontSize(10);
        doc.setTextColor(200, 150, 20);
        doc.text('PRODUCTS & SERVICES', 14, currentY);
        currentY += 6;
        report.productsServices.forEach((prod) => {
          doc.setTextColor(15, 23, 42);
          const itemLines = doc.splitTextToSize(`- ${prod.name}: ${prod.description}`, 182);
          doc.text(itemLines, 14, currentY);
          currentY += (itemLines.length * 4.5) + 2;
        });
        currentY += 10;
      }

      if (report.painPoints && report.painPoints.length > 0) {
        doc.setFontSize(10);
        doc.setTextColor(200, 150, 20);
        doc.text('AI-GENERATED PAIN POINTS', 14, currentY);
        currentY += 6;
        report.painPoints.forEach((point) => {
          doc.setTextColor(15, 23, 42);
          const pointLines = doc.splitTextToSize(`- ${point}`, 182);
          doc.text(pointLines, 14, currentY);
          currentY += (pointLines.length * 4.5) + 3;
        });
        currentY += 10;
      }

      if (report.competitors && report.competitors.length > 0) {
        doc.setFontSize(10);
        doc.setTextColor(200, 150, 20);
        doc.text('COMPETITORS', 14, currentY);
        currentY += 6;
        report.competitors.forEach((comp) => {
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.text(comp.name, 14, currentY);
          doc.setTextColor(59, 130, 246);
          doc.text(comp.website, 70, currentY);
          currentY += 6;
        });
      }

      const pdfBase64 = doc.output('datauristring').split(',')[1];

      // Submit
      const response = await fetch('/api/discord', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantName,
          applicantEmail,
          companyName: report.companyName,
          companyWebsite: report.website,
          pdfBase64,
          discordBotToken,
          discordChannelId
        })
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Failed upload');
      }

      showToast('Report uploaded to Discord!', 'success');
      
      // Update UI message to show success
      setMessages(prev => prev.map(m => {
        if (m.report && m.report.companyName === report.companyName) {
          return { ...m, isUploadedToDiscord: true };
        }
        return m;
      }));

    } catch (err) {
      console.error(err);
      showToast(`Discord Bot failed: ${err.message}`, 'error');
    }
  };

  // Submit search query
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!inputValue.trim() || isResearching) return;

    // Allow empty keys on client-side, fallback is handled securely on the server-side

    const queryText = inputValue.trim();
    setInputValue('');
    setIsResearching(true);
    setCurrentCrawlStep(0);

    // Add user query
    const userMsgId = Date.now().toString();
    setMessages([{
      id: userMsgId,
      role: 'user',
      content: queryText
    }]);

    // Assistant placeholder
    const assistantMsgId = (Date.now() + 1).toString();
    const statusSteps = [
      'Resolving official website...',
      'Crawling homepage & key business pages...',
      'Enriching details with search engines...',
      'Analyzing and extracting AI business insights...',
      'Constructing competitor analysis suggestions...'
    ];

    setMessages(prev => [...prev, {
      id: assistantMsgId,
      role: 'assistant',
      statusData: { steps: statusSteps, current: 0 }
    }]);

    let stepCount = 0;
    loadingIntervalRef.current = setInterval(() => {
      stepCount++;
      if (stepCount < statusSteps.length) {
        setCurrentCrawlStep(stepCount);
        setMessages(prev => prev.map(m => {
          if (m.id === assistantMsgId) {
            return {
              ...m,
              statusData: { ...m.statusData, current: stepCount }
            };
          }
          return m;
        }));
      } else {
        clearInterval(loadingIntervalRef.current);
      }
    }, 2800);

    try {
      const activeModelName = selectedModel === 'custom' ? customModel : selectedModel;
      
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryText,
          openRouterApiKey,
          serperApiKey,
          model: activeModelName
        })
      });

      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
      }

      const resData = await response.json();
      
      if (!response.ok) {
        throw new Error(resData.error || 'Server error occurred');
      }

      setMessages(prev => prev.map(m => {
        if (m.id === assistantMsgId) {
          return {
            id: assistantMsgId,
            role: 'assistant',
            report: resData,
            statusData: null
          };
        }
        return m;
      }));

      showToast('Research complete!', 'success');

      // Auto Send to Discord if configured
      if (applicantName && applicantEmail && discordBotToken && discordChannelId) {
        setTimeout(() => {
          handleSendToDiscord(resData);
        }, 1500);
      }

    } catch (err) {
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
      }

      setMessages(prev => prev.map(m => {
        if (m.id === assistantMsgId) {
          return {
            id: assistantMsgId,
            role: 'assistant',
            content: `Failed to research company: ${err.message}. Please check your API keys and search parameters.`,
            statusData: { error: err.message }
          };
        }
        return m;
      }));

      showToast(err.message, 'error');
    } finally {
      setIsResearching(false);
    }
  };

  const handleClearChat = () => {
    if (isResearching) return;
    setMessages([]);
    showToast('Dashboard reset', 'info');
  };

  return (
    <div className="app-container">
      <Head>
        <title>Company Intelligence Research | Relu Consultancy</title>
        <meta name="description" content="Search and analyze any company in minutes." />
      </Head>

      {/* Mockup Sidebar Layout */}
      <aside className={`sidebar ${isSidebarOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo-icon">R</div>
          <div className="logo-meta">
            <span className="logo-title">Relu Consultancy</span>
            <span className="logo-subtitle">COMPANY INTELLIGENCE</span>
          </div>
        </div>

        <div className="sidebar-actions">
          <button className="new-research-btn" onClick={handleClearChat} disabled={isResearching}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New Research
          </button>
        </div>

        {/* Mockup Sidebar Tabs Toggle */}
        <div className="sidebar-tabs">
          <button 
            type="button" 
            className={`sidebar-tab-btn ${sidebarTab === 'api' ? 'active' : ''}`}
            onClick={() => setSidebarTab('api')}
          >
            API
          </button>
          <button 
            type="button" 
            className={`sidebar-tab-btn ${sidebarTab === 'discord' ? 'active' : ''}`}
            onClick={() => setSidebarTab('discord')}
          >
            DISCORD
          </button>
        </div>

        {/* Tab Forms */}
        <form onSubmit={handleSaveSettings} className="sidebar-content">
          {sidebarTab === 'api' ? (
            <div className="settings-section">
              <div className="form-group">
                <label>OPENROUTER API KEY</label>
                <div className="input-wrapper">
                  <input
                    type="password"
                    placeholder="sk-or-v1-..."
                    value={openRouterApiKey}
                    onChange={(e) => setOpenRouterApiKey(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>SERPER.DEV API KEY</label>
                <div className="input-wrapper">
                  <input
                    type="password"
                    placeholder="Your Serper key..."
                    value={serperApiKey}
                    onChange={(e) => setSerperApiKey(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>AI MODEL</label>
                <div className="input-wrapper">
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                  >
                    <option value="google/gemini-2.5-flash">Gemini 2.5 Flash</option>
                    <option value="meta-llama/llama-3.1-8b-instruct:free">Llama 3.1 8B Free</option>
                    <option value="meta-llama/llama-3.1-70b-instruct">Llama 3.1 70B</option>
                    <option value="openai/gpt-4o-mini">GPT-4o Mini</option>
                    <option value="custom">Custom OpenRouter Model</option>
                  </select>
                </div>
              </div>

              {selectedModel === 'custom' && (
                <div className="form-group animate-slide">
                  <label>CUSTOM MODEL IDENTIFIER</label>
                  <div className="input-wrapper">
                    <input
                      type="text"
                      placeholder="e.g. anthropic/claude-3.5-sonnet"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="settings-section">
              <div className="discord-notice-box">
                <strong>Discord Bot Integration</strong>
                <p>After research completes, the report auto-sends to your configured channel.</p>
              </div>

              <div className="form-group">
                <label>BOT TOKEN</label>
                <div className="input-wrapper">
                  <input
                    type="password"
                    placeholder="Bot token..."
                    value={discordBotToken}
                    onChange={(e) => setDiscordBotToken(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>CHANNEL ID</label>
                <div className="input-wrapper">
                  <input
                    type="text"
                    placeholder="Discord Channel ID..."
                    value={discordChannelId}
                    onChange={(e) => setDiscordChannelId(e.target.value)}
                  />
                </div>
              </div>

              <div className="applicant-details-divider">
                <span>APPLICANT DETAILS</span>
              </div>

              <div className="form-group">
                <label>Full Name</label>
                <div className="input-wrapper">
                  <input
                    type="text"
                    placeholder="Your full name"
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <div className="input-wrapper">
                  <input
                    type="email"
                    placeholder="email@example.com"
                    value={applicantEmail}
                    onChange={(e) => setApplicantEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <button type="submit" className="save-config-btn">
            {sidebarTab === 'api' ? 'Save Configuration' : 'Save Discord Config'}
          </button>
        </form>

        {/* Mockup Instructions Checklist in Sidebar bottom */}
        <div className="sidebar-instruction-steps">
          <span className="step-title">HOW IT WORKS</span>
          <div className="step-item">
            <span className="step-number">1</span>
            <span className="step-text">Enter a company name or URL.</span>
          </div>
          <div className="step-item">
            <span className="step-number">2</span>
            <span className="step-text">Serperdev searches and crawls it.</span>
          </div>
          <div className="step-item">
            <span className="step-number">3</span>
            <span className="step-text">OpenRouter AI generates insights.</span>
          </div>
          <div className="step-item">
            <span className="step-number">4</span>
            <span className="step-text">Download a professional PDF report.</span>
          </div>
        </div>

        <div className="sidebar-footer">
          <span>OPENROUTER  •  SERPER  •  JSPDF</span>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="chat-container">
        
        {/* Mobile Header Bar */}
        <header className="chat-header">
          <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          
          <div className="chat-header-title">
            Company Research <span className="pulse-dot-pills">● LIVE</span>
          </div>
          
          <div style={{ width: 36 }}></div> {/* spacer */}
        </header>

        {/* Workspace messages area */}
        <div className="messages-wrapper">
          
          {messages.length === 0 && (
            <div className="welcome-screen">
              <span className="gold-subtitle">AI-POWERED INTELLIGENCE</span>
              <h1>Know any company<br/>in minutes.</h1>
              <p>Enter a company name or website URL to get AI-powered insights, competitor analysis, pain points, and a professional PDF report.</p>
              
              <div className="suggested-capsules-row">
                <button className="capsule-btn" onClick={() => handleSuggestionClick('stripe.com')}>stripe.com</button>
                <button className="capsule-btn" onClick={() => handleSuggestionClick('Tesla')}>Tesla</button>
                <button className="capsule-btn" onClick={() => handleSuggestionClick('Microsoft')}>Microsoft</button>
                <button className="capsule-btn" onClick={() => handleSuggestionClick('OpenAI')}>OpenAI</button>
              </div>

              <div className="sidebar-guide-prompt">
                Configure API keys in the sidebar to get started
              </div>
            </div>
          )}

          {messages.map((m) => {
            if (m.role === 'user') return null; // In mockup, we don't display user message bubbles, we directly show reports or steps!
            
            return (
              <div key={m.id} className="assistant-result-wrap">
                {/* Active Loading step tracker */}
                {m.statusData && m.statusData.steps && (
                  <div className="status-tracker">
                    {m.statusData.steps.map((step, idx) => {
                      let statusClass = 'status-step';
                      let icon = <div className="spinner" />;

                      if (m.statusData.error) {
                        statusClass += ' error';
                        icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>;
                      } else if (idx < m.statusData.current) {
                        statusClass += ' completed';
                        icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>;
                      } else if (idx === m.statusData.current) {
                        statusClass += ' active';
                        icon = <div className="spinner" />;
                      } else {
                        icon = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-subtle)" strokeWidth="2"><circle cx="12" cy="12" r="10"/></svg>;
                      }

                      return (
                        <div key={idx} className={statusClass}>
                          <div className="status-step-icon">{icon}</div>
                          <span>{step}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Main Mockup Report Display */}
                {m.report && (
                  <div className="report-layout">
                    
                    {/* Header: Company Name & COMPLETE Badge */}
                    <div className="report-header-box">
                      <div className="report-title-row">
                        <h2 className="report-company-title">{m.report.companyName}</h2>
                        <span className="research-complete-badge">RESEARCH COMPLETE</span>
                      </div>
                      <a href={m.report.website} className="report-company-website-link" target="_blank" rel="noreferrer">
                        {m.report.website}
                      </a>
                    </div>

                    {/* Metadata Grid (Phone & Address Cards) */}
                    <div className="report-metadata-row">
                      <div className="metadata-card">
                        <span className="card-label">PHONE</span>
                        <span className="card-value">{m.report.phone || 'Not publicly listed'}</span>
                      </div>
                      
                      <div className="metadata-card">
                        <span className="card-label">ADDRESS</span>
                        <span className="card-value">{m.report.address || 'Not publicly listed'}</span>
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="report-content-section">
                      <span className="section-label-gold">EXECUTIVE SUMMARY</span>
                      <p className="summary-text-block">{m.report.summary}</p>
                    </div>

                    {/* Products and Services as Capsule Badges */}
                    {m.report.productsServices && m.report.productsServices.length > 0 && (
                      <div className="report-content-section">
                        <span className="section-label-gold">PRODUCTS & SERVICES</span>
                        <div className="product-badges-wrap">
                          {m.report.productsServices.map((p, idx) => (
                            <span key={idx} className="product-badge-capsule" title={p.description}>
                              {p.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* AI-Generated Pain Points */}
                    {m.report.painPoints && m.report.painPoints.length > 0 && (
                      <div className="report-content-section">
                        <span className="section-label-gold">AI-GENERATED PAIN POINTS</span>
                        <ul className="pain-points-bullet-list">
                          {m.report.painPoints.map((p, idx) => (
                            <li key={idx}>
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Competitors List Cards */}
                    {m.report.competitors && m.report.competitors.length > 0 && (
                      <div className="report-content-section">
                        <span className="section-label-gold">COMPETITORS</span>
                        <div className="competitors-cards-grid">
                          {m.report.competitors.map((c, idx) => (
                            <div key={idx} className="competitor-item-card">
                              <span className="comp-card-name">{c.name}</span>
                              <a href={c.website} className="comp-card-link" target="_blank" rel="noreferrer">
                                {c.website}
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Report Buttons */}
                    <div className="report-actions-row">
                      <button className="download-pdf-btn" onClick={() => handleDownloadPdf(m.report)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        Download PDF Report
                      </button>

                      <button 
                        className={`discord-send-btn ${m.isUploadedToDiscord ? 'sent' : ''}`}
                        onClick={() => handleSendToDiscord(m.report)}
                      >
                        {m.isUploadedToDiscord ? (
                          <>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            Sent to Discord
                          </>
                        ) : (
                          <>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                            Send to Discord
                          </>
                        )}
                      </button>
                    </div>

                  </div>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar area (Matches Mockup bottom style) */}
        <div className="input-area-container">
          <form onSubmit={handleSubmit} className="input-box-wrapper">
            <input
              type="text"
              className="chat-input"
              placeholder="Enter a company name (e.g. Stripe) or website URL (e.g. https://stripe.com)..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isResearching}
            />
            
            <button type="submit" className="research-submit-btn" disabled={!inputValue.trim() || isResearching}>
              Research →
            </button>
          </form>
        </div>

      </main>

      {/* Toast Notification Popups */}
      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.type === 'success' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>}
          {toast.type === 'error' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
          {toast.type === 'warning' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>}
          <span>{toast.message}</span>
        </div>
      )}

    </div>
  );
}
