import { useState, useEffect, useRef } from 'react'
import { Activity, ShieldCheck, AlertCircle, ArrowRight, ArrowLeft, RotateCcw, LogOut, Lock, User, Info, Brain, Stethoscope, FileText, Sun, Moon, Sparkles, LineChart, Heart, ChevronDown, Settings, X, Download, Globe, Users, LayoutDashboard, Clock, Stethoscope as StethIcon } from 'lucide-react'

import NearbyClinics from './NearbyClinics.jsx'
import DiagnosticSupport from './DiagnosticSupport.jsx'
import './index.css'

const AQ10_QUESTIONS = [
  { id: 'A1_Score', text: 'I often notice small sounds when others do not.' },
  { id: 'A2_Score', text: 'I usually concentrate more on the whole picture, rather than the small details.' },
  { id: 'A3_Score', text: 'I find it easy to do more than one thing at once.' },
  { id: 'A4_Score', text: 'If there is an interruption, I can switch back to what I was doing very quickly.' },
  { id: 'A5_Score', text: "I find it easy to 'read between the lines' when someone is talking to me." },
  { id: 'A6_Score', text: 'I know how to tell if someone listening to me is getting bored.' },
  { id: 'A7_Score', text: "When I'm reading a story I find it difficult to work out the characters' intentions." },
  { id: 'A8_Score', text: 'I like to collect information about categories of things.' },
  { id: 'A9_Score', text: 'I find it easy to work out what someone is thinking or feeling just by looking at their face.' },
  { id: 'A10_Score', text: "I find it difficult to work out people's intentions." }
];

const mapResponseToBinary = (questionId, value) => {
  const agreeKeys = ['A1_Score', 'A7_Score', 'A8_Score', 'A10_Score'];
  const isAgreeResponse = value === 'agree' || value === 'slightly_agree';
  const isDisagreeResponse = value === 'disagree' || value === 'slightly_disagree';

  if (agreeKeys.includes(questionId)) {
    return isAgreeResponse ? '1' : '0';
  } else {
    return isDisagreeResponse ? '1' : '0';
  }
};

const formatReportKey = (key) => {
  if (key.endsWith('_Score')) {
    const num = key.replace('Score', '').replace('A', '').replace('_', '');
    return `Question ${num}`;
  }
  const map = {
    age: 'Age',
    gender: 'Gender',
    ethnicity: 'Ethnicity',
    jaundice: 'Born with Jaundice',
    austim: 'Family Autism History',
    contry_of_res: 'Country of Residence',
    used_app_before: 'Used Screening App Before',
    relation: 'Relation to Patient',
    result: 'Total Clinical Score'
  };
  return map[key] || key;
};

const formatReportValue = (key, value) => {
  if (key.endsWith('_Score')) {
    const rawMap = {
      'agree': 'Agree',
      'slightly_agree': 'Slightly Agree',
      'slightly_disagree': 'Slightly Disagree',
      'disagree': 'Disagree',
      '1': 'Agree (Scored 1)',
      '0': 'Disagree (Scored 0)'
    };
    if (rawMap[value]) return rawMap[value];

    // Fallback/Database records which store binary scores (0 or 1)
    const isOne = value === 1 || value === '1';
    const agreeKeys = ['A1_Score', 'A7_Score', 'A8_Score', 'A10_Score'];
    if (agreeKeys.includes(key)) {
      return isOne ? 'Agree (Scored 1)' : 'Disagree (Scored 0)';
    } else {
      return isOne ? 'Disagree (Scored 1)' : 'Agree (Scored 0)';
    }
  }
  if (typeof value === 'string') {
    if (value === 'yes') return 'Yes';
    if (value === 'no') return 'No';
    if (value === 'm') return 'Male';
    if (value === 'f') return 'Female';
  }
  return String(value);
};

const getDomainCategory = (index) => {
  const categories = [
    'Sensory Sensitivity & Detail Attention',
    'Global vs. Local Processing',
    'Multitasking & Cognitive Load',
    'Executive Transition & Task Switching',
    'Social Communication & Inference',
    'Social Feedback & Audience Monitoring',
    'Cognitive Empathy & Narrative Intent',
    'Systemizing & Categorization Affinity',
    'Facial Affect & Social Recognition',
    'Social Cognition & Intentional Attribution'
  ];
  return categories[index] || 'Behavioral Screening';
};

const getDomainDescription = (index) => {
  const descriptions = [
    'Evaluates sensitivity to ambient sensory stimuli and detail orientation, specifically noticing background noises that others typically filter out.',
    'Assesses global versus local processing styles: whether you naturally prioritize the overall context or focus on individual components.',
    'Measures perceived ease and cognitive load when managing multiple activities or conversations simultaneously.',
    'Reflects executive functioning flexibility: how easily and quickly you can return to a task after an unexpected interruption.',
    'Examines understanding of non-literal language and implicit communication, such as reading between the lines.',
    'Assesses real-time social feedback monitoring, specifically detecting if someone listening to you is disengaged or bored.',
    'Evaluates reading narrative intentions: the capacity to infer complex characters’ underlying motivations and thoughts in text.',
    'Measures systemizing tendencies: an affinity for categorizing, cataloging, and collecting detailed facts about categories of interest.',
    'Assesses facial emotional decoding: the ability to determine a person\'s feelings or thoughts solely by reading facial expressions.',
    'Measures theory of mind: the ability to reason about and interpret the social intentions and expectations of other people.'
  ];
  return descriptions[index] || 'Part of the standardized Autism-Spectrum Quotient screening.';
};

const getInitials = (name) => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const getInitialsGradient = (name) => {
  const gradients = [
    'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)',
    'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
    'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
    'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
    'linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)',
    'linear-gradient(135deg, #84cc16 0%, #10b981 100%)',
  ];
  if (!name) return gradients[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
};

const getAvatarUrlForAge = (username, age, gender) => {
  const parsedAge = parseInt(age);
  const seed = encodeURIComponent(username);
  const isFemale = gender === 'f';
  const isMale = gender === 'm';

  // ── FEMALE avatars ── adventurer = clearly feminine illustrated face
  if (isFemale) {
    if (isNaN(parsedAge) || (parsedAge >= 20 && parsedAge <= 59)) {
      // Adult female: adventurer with feminine hair colours
      return `https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}&hair=long01,long02,long03,long04,long05,long06,long07,long08,long09,long10,long11,long12,long13,long14,long15,long16,long17,long18,long19,long20,long21,long22,long23,long24,long25,long26&skinColor=f2d3b1,f8d9ad,fcead0,e8b49a,c8956c,a16e4b,7d4f2d&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
    } else if (parsedAge <= 12) {
      // Child female: pixel-art with sex=female
      return `https://api.dicebear.com/7.x/pixel-art/svg?seed=${seed}&sex[]=female`;
    } else if (parsedAge <= 19) {
      // Teen female: lorelei (naturally feminine face, no beard)
      return `https://api.dicebear.com/7.x/lorelei/svg?seed=${seed}&beardProbability=0&hairColor=000000,2c1b18,a55728,b5651d,d4a017,e2b04a&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
    } else {
      // Senior female: big-ears with feminine style
      return `https://api.dicebear.com/7.x/adventurer/svg?seed=senior-${seed}&hair=long01,long02,long03,long04,long05,long06,long07,long08&hairColor=9e9e9e,bdbdbd,ffffff,e0e0e0&backgroundColor=b6e3f4,c0aede,d1d4f9`;
    }
  }

  // ── MALE avatars ── micah = clearly masculine/gender-neutral face illustration
  if (isMale) {
    if (isNaN(parsedAge) || (parsedAge >= 20 && parsedAge <= 59)) {
      // Adult male: micah with masculine ear-rings off, short hair
      return `https://api.dicebear.com/7.x/micah/svg?seed=${seed}&baseColor=f9c9b6,f7d194,e8b49a,c8956c,a16e4b,7d4f2d&earRingsProbability=0&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
    } else if (parsedAge <= 12) {
      // Child male: pixel-art with sex=male
      return `https://api.dicebear.com/7.x/pixel-art/svg?seed=${seed}&sex[]=male`;
    } else if (parsedAge <= 19) {
      // Teen male: lorelei-neutral (gender-neutral teen face)
      return `https://api.dicebear.com/7.x/lorelei-neutral/svg?seed=${seed}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
    } else {
      // Senior male: notionists (can have beard = masculine)
      return `https://api.dicebear.com/7.x/notionists/svg?seed=${seed}&backgroundColor=b6e3f4,c0aede,d1d4f9`;
    }
  }

  // ── UNSPECIFIED gender ── neutral personas style
  return `https://api.dicebear.com/7.x/personas/svg?seed=${seed}`;
};

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [username, setUsername] = useState(localStorage.getItem('username') || '');
  const [userAge, setUserAge] = useState(parseInt(localStorage.getItem('userAge')) || 25);
  const [userGender, setUserGender] = useState(localStorage.getItem('userGender') || 'f');
  const [userFullname, setUserFullname] = useState(localStorage.getItem('userFullname') || '');
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'register'
  const [authForm, setAuthForm] = useState({ username: '', password: '', age: '', gender: 'f', fullname: '' });
  const [authError, setAuthError] = useState(null);
  const [authStatus, setAuthStatus] = useState('idle');
  const [mousePos, setMousePos] = useState({ x: '50%', y: '50%' });
  const rafRef = useRef(null);

  const handleMouseMove = (e) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    rafRef.current = requestAnimationFrame(() => {
      setMousePos({ x: `${x}px`, y: `${y}px` });
    });
  };

  const [step, setStep] = useState(0);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [activePage, setActivePage] = useState('home'); // 'home' | 'diagnostic'

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [options, setOptions] = useState(null);

  const [showProfile, setShowProfile] = useState(false);
  const [diagnosticsHistory, setDiagnosticsHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const handleDownloadReport = () => {
    try {
      const element = document.getElementById('clinical-report-content');

      let dateStr = "Report";
      if (selectedReport && selectedReport.timestamp) {
        const d = new Date(selectedReport.timestamp);
        dateStr = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, '0') + "-" + String(d.getDate()).padStart(2, '0');
      }

      const filename = `ASD_Screening_${dateStr}.pdf`;

      const opt = {
        margin: 10,
        filename: filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      if (window.html2pdf) {
        // Completely bypass Blob URLs and use a raw Base64 data string
        window.html2pdf().set(opt).from(element).toPdf().get('pdf').then((pdf) => {
          const pdfBase64 = pdf.output('datauristring');

          const link = document.createElement('a');
          link.style.display = 'none';
          link.href = pdfBase64;
          link.download = filename;

          document.body.appendChild(link);
          link.click();

          setTimeout(() => {
            document.body.removeChild(link);
          }, 100);
        });
      } else {
        console.error("html2pdf library is not loaded.");
        alert("PDF generator not ready. Please refresh the page.");
      }

    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("There was an issue generating the PDF. Please try again.");
    }
  };

  const [formData, setFormData] = useState({
    A1_Score: null, A2_Score: null, A3_Score: null, A4_Score: null, A5_Score: null,
    A6_Score: null, A7_Score: null, A8_Score: null, A9_Score: null, A10_Score: null,
    age: 25, gender: "f", ethnicity: "White-European", jaundice: "no",
    austim: "no", contry_of_res: "United States", used_app_before: "no",
    relation: "Self", patient_name: ""
  });

  useEffect(() => {
    fetch('http://127.0.0.1:5000/options')
      .then(res => res.json())
      .then(data => {
        if (!data.error) setOptions(data);
      })
      .catch(err => console.error("Error fetching options:", err));
  }, []);

  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const [activeAccordion, setActiveAccordion] = useState(null);

  const toggleAccordion = (index) => {
    setActiveAccordion(activeAccordion === index ? null : index);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setAuthError(null);
    setAuthStatus('idle');

    const endpoint = authMode === 'login' ? '/login' : '/register';
    const payload = {
      username: authForm.username,
      password: authForm.password
    };
    if (authMode === 'register') {
      payload.age = parseInt(authForm.age) || 25;
      payload.gender = authForm.gender || 'f';
      payload.fullname = authForm.fullname || '';
    }

    try {
      const response = await fetch(`http://127.0.0.1:5000${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok) {
        setAuthStatus('success');
        if (authMode === 'login') {
          setTimeout(() => {
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', authForm.username);
            localStorage.setItem('userAge', data.age);
            localStorage.setItem('userGender', data.gender);
            localStorage.setItem('userFullname', data.fullname);
            setToken(data.token);
            setUsername(authForm.username);
            setUserAge(data.age);
            setUserGender(data.gender);
            setUserFullname(data.fullname);
            setAuthStatus('idle');
          }, 1500); // Wait for success animation
        } else {
          setTimeout(() => {
            setAuthMode('login');
            setAuthForm({ username: '', password: '', age: '', gender: 'f', fullname: '' });
            setAuthError("Registration successful. Please login.");
            setAuthStatus('idle');
          }, 1500);
        }
      } else {
        setAuthStatus('error');
        setAuthError(data.error || "Authentication failed.");
        setTimeout(() => setAuthStatus('idle'), 500); // Remove shake class
      }
    } catch (err) {
      setAuthStatus('error');
      setAuthError("Failed to connect to the server.");
      setTimeout(() => setAuthStatus('idle'), 500);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('userAge');
    localStorage.removeItem('userGender');
    localStorage.removeItem('userFullname');
    setToken(null);
    setUsername('');
    setUserAge(25);
    setUserGender('f');
    setUserFullname('');
    resetForm();
    setShowProfile(false);
  };

  const fetchDiagnostics = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('http://127.0.0.1:5000/diagnostics', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDiagnosticsHistory(data);
      }
    } catch (err) {
      console.error("Failed to fetch diagnostics:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleOpenProfile = () => {
    setShowProfile(!showProfile);
    if (!showProfile) fetchDiagnostics();
  };



  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleQuestionAnswer = (score) => {
    const qId = AQ10_QUESTIONS[currentQIndex].id;
    setFormData(prev => ({ ...prev, [qId]: score }));

    setTimeout(() => {
      if (currentQIndex < 9) {
        setCurrentQIndex(currentQIndex + 1);
      } else {
        setStep(2);
      }
    }, 250);
  };

  const handlePrevQuestion = () => {
    if (currentQIndex > 0) {
      setCurrentQIndex(currentQIndex - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError(null);

    // Map Likert answers (agree, slightly_agree, slightly_disagree, disagree) to binary (1, 0)
    const submissionData = { ...formData };
    AQ10_QUESTIONS.forEach(q => {
      submissionData[q.id] = mapResponseToBinary(q.id, formData[q.id]);
    });

    try {
      const response = await fetch('http://127.0.0.1:5000/predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(submissionData)
      });

      const data = await response.json();

      if (response.ok) {
        setResult(data);
      } else {
        if (response.status === 401) {
          logout();
        }
        setError(data.error || "An error occurred during prediction.");
      }
    } catch (err) {
      setError("Failed to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setResult(null);
    setStep(0);
    setCurrentQIndex(0);
    setFormData({
      A1_Score: null, A2_Score: null, A3_Score: null, A4_Score: null, A5_Score: null,
      A6_Score: null, A7_Score: null, A8_Score: null, A9_Score: null, A10_Score: null,
      age: 25, gender: "f", ethnicity: "White-European", jaundice: "no",
      austim: "no", contry_of_res: "United States", used_app_before: "no", relation: "Self", patient_name: ""
    });
  };

  const retakeTest = () => {
    setResult(null);
    setStep(1);
    setCurrentQIndex(0);
    setFormData({
      A1_Score: null, A2_Score: null, A3_Score: null, A4_Score: null, A5_Score: null,
      A6_Score: null, A7_Score: null, A8_Score: null, A9_Score: null, A10_Score: null,
      age: 25, gender: "f", ethnicity: "White-European", jaundice: "no",
      austim: "no", contry_of_res: "United States", used_app_before: "no", relation: "Self", patient_name: ""
    });
  };

  if (!token) {
    return (
      <div
        className="app-container"
        style={{ display: 'flex', alignItems: 'center', minHeight: '100vh', padding: '2rem', maxWidth: '100%' }}
      >
        <div className="auth-wrapper">

          {/* ── LEFT INFO PANE ── */}
          <div className="auth-info-pane">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '0.75rem' }}>
              <Activity size={36} style={{ color: 'var(--primary-glow)', flexShrink: 0 }} />
              <div>
                <h1 style={{ margin: 0, fontSize: '1.9rem', textAlign: 'left', filter: 'none', background: 'var(--heading-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  ASD Screening Portal
                </h1>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--primary-glow)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  Clinical Diagnostic Tool
                </p>
              </div>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '2.5rem', lineHeight: '1.65' }}>
              An advanced, privacy-first screening platform powered by ensemble machine learning. Complete the AQ-10 questionnaire for a preliminary ASD assessment.
            </p>

            <div className="auth-info-card">
              <h3><Stethoscope size={16} style={{ color: 'var(--primary-glow)' }} /> Current Diagnostic Methods</h3>
              <p>
                Formal ASD diagnosis relies on comprehensive behavioral evaluations using the DSM-5 criteria. Clinicians use structured tools such as ADOS-2 and ADI-R, administered by licensed psychologists.
              </p>
            </div>

            <div className="auth-info-card">
              <h3><Brain size={16} style={{ color: 'var(--secondary-glow)' }} /> Modern Treatment Approaches</h3>
              <p>
                Treatments are individually tailored and may include Applied Behavior Analysis (ABA), speech-language therapy, occupational therapy, cognitive behavioral therapy (CBT), and social skills training.
              </p>
            </div>

            <div className="auth-info-card" style={{ marginBottom: 0 }}>
              <h3><Heart size={16} style={{ color: '#ef4444' }} /> Finding Autism Clinics Near You</h3>
              <p>
                Search for "adult ASD assessment" or "pediatric autism clinic" on Google Maps, or visit the Autism Speaks clinic directory at <span style={{ color: 'var(--primary-glow)', fontWeight: 600 }}>autismspeaks.org/resource-guide</span> for verified specialists near you.
              </p>
            </div>
          </div>

          {/* ── RIGHT FORM PANE ── */}
          <div
            className={`auth-form-pane ${authStatus === 'error' ? 'shake-animation' : ''}`}
            onMouseMove={handleMouseMove}
            style={{ '--mouse-x': mousePos.x, '--mouse-y': mousePos.y }}
          >
            {/* Success overlay */}
            {authStatus === 'success' && (
              <div className="auth-success-overlay">
                <div className="auth-success-icon">
                  <ShieldCheck size={36} color="white" />
                </div>
                <h3 style={{ color: 'var(--text-main)', margin: '0 0 0.5rem' }}>Login Successful!</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Redirecting to your dashboard…</p>
              </div>
            )}

            <div className="auth-form-content">
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <h2 style={{ color: 'var(--text-main)', fontSize: '1.75rem', marginBottom: '0.4rem' }}>
                  {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Secure access to your health dashboard</p>
              </div>

              {authError && (
                <div style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.35)', color: 'var(--error-color)', padding: '0.85rem 1rem', borderRadius: '10px', marginBottom: '1.5rem', fontSize: '0.88rem', textAlign: 'center' }}>
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit}>
                <div className="form-group">
                  <label className="form-label">Username</label>
                  <div style={{ position: 'relative' }}>
                    <User size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="text"
                      className="form-input"
                      style={{ paddingLeft: '2.5rem' }}
                      required
                      placeholder="Enter username"
                      value={authForm.username}
                      onChange={e => setAuthForm({ ...authForm, username: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="password"
                      className="form-input"
                      style={{ paddingLeft: '2.5rem' }}
                      required
                      placeholder="Enter password"
                      value={authForm.password}
                      onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                    />
                  </div>
                </div>

                {authMode === 'register' && (
                  <>
                    <div className="form-group animate-fade-in">
                      <label className="form-label">Full Name</label>
                      <div style={{ position: 'relative' }}>
                        <User size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                        <input
                          type="text"
                          className="form-input"
                          style={{ paddingLeft: '2.5rem' }}
                          required
                          placeholder="Enter your full name"
                          value={authForm.fullname || ''}
                          onChange={e => setAuthForm({ ...authForm, fullname: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="form-group animate-fade-in">
                      <label className="form-label">Age</label>
                      <div style={{ position: 'relative' }}>
                        <Clock size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                        <input
                          type="number"
                          className="form-input"
                          style={{ paddingLeft: '2.5rem' }}
                          required
                          min="1"
                          max="120"
                          placeholder="Enter your age"
                          value={authForm.age || ''}
                          onChange={e => setAuthForm({ ...authForm, age: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="form-group animate-fade-in">
                      <label className="form-label">Gender</label>
                      <div style={{ position: 'relative' }}>
                        <User size={16} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                        <select
                          className="form-select form-select-sleek"
                          style={{ paddingLeft: '2.5rem', width: '100%', height: '46px', borderRadius: '12px', background: 'var(--btn-icon-bg)', border: '1px solid var(--border-subtle)', color: 'var(--text-main)', outline: 'none' }}
                          required
                          value={authForm.gender || 'f'}
                          onChange={e => setAuthForm({ ...authForm, gender: e.target.value })}
                        >
                          <option value="f">Female</option>
                          <option value="m">Male</option>
                          <option value="others">Other / Prefer not to say</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '1.5rem', padding: '1rem' }}>
                  {loading
                    ? <span className="spinner" />
                    : <>{authMode === 'login' ? 'Secure Login' : 'Create Account'} <ArrowRight size={18} style={{ marginLeft: '0.5rem' }} /></>}
                </button>
              </form>

              <div className="auth-toggle" style={{ marginTop: '1.5rem' }}>
                {authMode === 'login' ? "Don't have an account?" : 'Already have an account?'}
                <button onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(null); }}>
                  {authMode === 'login' ? 'Sign up free' : 'Sign in'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="global-header">
        <div className="brand-logo">
          <Activity className="brand-icon" size={28} />
          <span>ASD Screening</span>
        </div>

        {/* ── Centre Nav ── */}
        <nav className="header-nav">
          <button
            className={`header-nav-btn ${activePage === 'home' ? 'active' : ''}`}
            onClick={() => { setActivePage('home'); setStep(0); setResult(null); }}
          >
            <LayoutDashboard size={15} /> Dashboard
          </button>
          <button
            className={`header-nav-btn ${activePage === 'diagnostic' ? 'active' : ''}`}
            onClick={() => setActivePage('diagnostic')}
          >
            <Stethoscope size={15} /> Diagnostic &amp; Support
          </button>
        </nav>

        <div className="header-actions">
          <button onClick={toggleTheme} className="theme-toggle-btn" title="Toggle Theme">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <div className="profile-dropdown-container">
            <div className="user-info-box" onClick={handleOpenProfile} style={{ cursor: 'pointer' }}>
              <img
                src={getAvatarUrlForAge(username, userAge, userGender)}
                alt="User Avatar"
                className="user-avatar"
                style={{ border: 'none' }}
              />
              <div className="user-details">
                <span className="user-name">{userFullname || username || 'User'}</span>
                <span className="user-role">Patient</span>
              </div>
              <ChevronDown size={16} style={{ color: 'var(--text-muted)', transform: showProfile ? 'rotate(180deg)' : 'none', transition: '0.3s' }} />
            </div>

            {showProfile && (
              <div className="profile-dropdown" onClick={e => e.stopPropagation()}>
                {/* Top Action Bar */}
                <div className="profile-top-bar">
                  <button onClick={logout} className="profile-top-signout-btn">
                    <LogOut size={14} /> Sign Out
                  </button>
                  <button className="close-modal-btn" onClick={() => setShowProfile(false)}>
                    <X size={14} />
                  </button>
                </div>

                {/* Identity Banner */}
                <div className="profile-identity" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', width: '100%' }}>
                    <img
                      src={getAvatarUrlForAge(username, userAge, userGender)}
                      alt="Avatar"
                      className="profile-avatar-lg"
                    />
                    <div className="profile-identity-info">
                      <h4>{userFullname || username}</h4>
                      <p>@{username} · Patient</p>
                    </div>
                  </div>

                  {/* Personal Info Badges */}
                  <div style={{ display: 'flex', gap: '0.5rem', width: '100%', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                    <span className="profile-info-badge" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', padding: '0.2rem 0.5rem', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Age: {userAge} yrs
                    </span>
                    <span className="profile-info-badge" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', padding: '0.2rem 0.5rem', fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                      Gender: {userGender === 'f' ? 'Female' : userGender === 'm' ? 'Male' : userGender || 'Unspecified'}
                    </span>
                  </div>
                </div>

                {/* Stats Row */}
                <div className="profile-stats-row">
                  <div className="profile-stat">
                    <div className="profile-stat-value">{diagnosticsHistory.length}</div>
                    <div className="profile-stat-label">Screenings</div>
                  </div>
                  <div className="profile-stat">
                    <div className="profile-stat-value">
                      {diagnosticsHistory.length > 0
                        ? (diagnosticsHistory[0].prediction === 1 ? '＋' : '−')
                        : '—'}
                    </div>
                    <div className="profile-stat-label">Last Result</div>
                  </div>
                  <div className="profile-stat">
                    <div className="profile-stat-value">
                      {diagnosticsHistory.length > 0
                        ? `${Math.round(diagnosticsHistory[0].confidence * 100)}%`
                        : '—'}
                    </div>
                    <div className="profile-stat-label">Confidence</div>
                  </div>
                </div>

                {/* History Section */}
                <div className="profile-body">
                  <p className="profile-section-label">Screening History</p>

                  {loadingHistory ? (
                    <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                      <span className="spinner" style={{ margin: '0 auto' }} />
                    </div>
                  ) : diagnosticsHistory.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.25rem 0', fontSize: '0.85rem' }}>
                      No past diagnostics found.{' '}
                      <span style={{ display: 'block', marginTop: '0.3rem', fontSize: '0.78rem' }}>Complete your first screening to see history here.</span>
                    </div>
                  ) : (
                    <div className="history-list">
                      {diagnosticsHistory.map(diag => {
                        const isPos = diag.prediction === 1;
                        return (
                          <div key={diag.id} className="history-card" onClick={() => setSelectedReport(diag)}>
                            <div
                              className="history-result-dot"
                              style={{ background: isPos ? '#ef4444' : '#10b981', color: isPos ? '#ef4444' : '#10b981' }}
                            />
                            <div className="history-info">
                              <h4>{new Date(diag.timestamp).toLocaleDateString()} · {new Date(diag.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</h4>
                              <p>{isPos ? 'Positive' : 'Negative'} · {Math.round(diag.confidence * 100)}% confidence</p>
                            </div>
                            <div className="history-actions">
                              <button className="download-btn" onClick={e => { e.stopPropagation(); setSelectedReport(diag); }} title="View Clinical Report">
                                <FileText size={12} /> View
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="app-container" style={{ maxWidth: activePage === 'diagnostic' ? '1000px' : (step === 0 && !result) ? '900px' : '1100px' }}>

        {/* ── Page routing ── */}
        {activePage === 'diagnostic' ? (
          <DiagnosticSupport />
        ) : (
          <>
            {error && (
              <div className="glass-panel" style={{ backgroundColor: '#fee2e2', borderColor: '#fca5a5', marginBottom: '2rem', padding: '1rem' }}>
                <h3 style={{ color: '#b91c1c', display: 'flex', alignItems: 'center', fontSize: '1.1rem', margin: 0 }}>
                  <AlertCircle className="mr-2" /> {error}
                </h3>
              </div>
            )}

            {!result ? (
              <>
                {step === 0 && (
                  <div className="animate-fade-in">
                    {/* ── Welcome Banner ───────────────────────────────────── */}
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(99,102,241,0.18) 0%, rgba(139,92,246,0.12) 50%, rgba(6,182,212,0.08) 100%)',
                      border: '1px solid rgba(99,102,241,0.25)',
                      borderRadius: '20px',
                      padding: '2rem 2.5rem',
                      marginBottom: '2rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1.5rem',
                      position: 'relative',
                      overflow: 'hidden'
                    }}>
                      <div style={{ position: 'absolute', top: '-40px', right: '-40px', width: '180px', height: '180px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)', pointerEvents: 'none' }} />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                          <Sparkles size={16} style={{ color: '#6366f1' }} />
                          <span style={{ fontSize: '0.78rem', color: '#6366f1', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>ASD Screening Portal</span>
                        </div>
                        <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.8rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.2 }}>
                          Welcome back, {userFullname ? userFullname.split(' ')[0] : username}
                        </h2>
                        <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-muted)', maxWidth: '480px', lineHeight: 1.6 }}>
                          Secure, private early screening powered by an ensemble of machine learning models. Results are informational only — always consult a clinical specialist.
                        </p>
                      </div>
                      <button
                        onClick={() => setStep(1)}
                        className="btn btn-primary"
                        style={{ width: 'auto', padding: '0.85rem 2rem', fontSize: '0.95rem', whiteSpace: 'nowrap', flexShrink: 0, borderRadius: '12px' }}
                      >
                        <FileText className="mr-2" size={18} /> Start AQ-10 Assessment
                      </button>
                    </div>

                    {/* Stat Cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                      {[
                        { icon: <FileText size={20} />, label: 'Total Screenings', value: diagnosticsHistory.length, color: '#6366f1', bg: 'rgba(99,102,241,0.1)', border: 'rgba(99,102,241,0.25)' },
                        { icon: <ShieldCheck size={20} />, label: 'Last Result', value: diagnosticsHistory.length > 0 ? (diagnosticsHistory[0].prediction === 1 ? 'Positive' : 'Negative') : '—', color: diagnosticsHistory.length > 0 ? (diagnosticsHistory[0].prediction === 1 ? '#f43f5e' : '#10b981') : '#64748b', bg: diagnosticsHistory.length > 0 ? (diagnosticsHistory[0].prediction === 1 ? 'rgba(244,63,94,0.08)' : 'rgba(16,185,129,0.08)') : 'rgba(100,116,139,0.08)', border: diagnosticsHistory.length > 0 ? (diagnosticsHistory[0].prediction === 1 ? 'rgba(244,63,94,0.2)' : 'rgba(16,185,129,0.2)') : 'rgba(100,116,139,0.2)' },
                        { icon: <Brain size={20} />, label: 'Confidence', value: diagnosticsHistory.length > 0 ? `${Math.round(diagnosticsHistory[0].confidence * 100)}%` : '—', color: '#06b6d4', bg: 'rgba(6,182,212,0.08)', border: 'rgba(6,182,212,0.2)' },
                        { icon: <Stethoscope size={20} />, label: 'AQ-10 Tool', value: '10 Qs', color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)' },
                      ].map((card, i) => (
                        <div key={i} style={{ background: card.bg, border: `1px solid ${card.border}`, borderRadius: '16px', padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div style={{ color: card.color }}>{card.icon}</div>
                          <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1 }}>{card.value}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>{card.label}</div>
                        </div>
                      ))}
                    </div>

                    {/* Two-col layout */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
                      <div className="info-card" style={{ padding: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <LineChart size={18} style={{ color: 'var(--primary-glow)' }} />
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Recent Screenings</h3>
                          </div>
                          {diagnosticsHistory.length > 0 && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-subtle)', borderRadius: '20px', padding: '0.1rem 0.5rem' }}>
                              {diagnosticsHistory.length} total
                            </span>
                          )}
                        </div>
                        {diagnosticsHistory.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)' }}>
                            <FileText size={32} style={{ opacity: 0.3, display: 'block', margin: '0 auto 0.75rem' }} />
                            <p style={{ margin: 0, fontSize: '0.85rem' }}>No screenings yet</p>
                            <p style={{ margin: '0.25rem 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Start your first AQ-10 assessment above</p>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                            {diagnosticsHistory.slice(0, 4).map(diag => {
                              const isPos = diag.prediction === 1;
                              return (
                                <div key={diag.id} onClick={() => setSelectedReport(diag)}
                                  style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.75rem', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', cursor: 'pointer', transition: 'background 0.2s' }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                                >
                                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isPos ? '#f43f5e' : '#10b981', flexShrink: 0 }} />
                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>{isPos ? 'Positive' : 'Negative'} · {Math.round(diag.confidence * 100)}%</div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{new Date(diag.timestamp).toLocaleDateString()} {new Date(diag.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                  </div>
                                  <FileText size={13} style={{ color: 'var(--text-muted)', opacity: 0.6 }} />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div className="info-card" style={{ padding: '1.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <Brain size={18} style={{ color: 'var(--primary-glow)' }} />
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>About ASD</h3>
                          </div>
                          <p style={{ fontSize: '0.86rem', margin: 0, color: 'var(--text-muted)', lineHeight: 1.6 }}>Autism Spectrum Disorder is a neurodevelopmental condition affecting social interaction, communication, and behaviour. Early screening enables timely support.</p>
                        </div>
                        <div className="info-card" style={{ padding: '1.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                            <Stethoscope size={18} style={{ color: 'var(--primary-glow)' }} />
                            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>How the AQ-10 Works</h3>
                          </div>
                          <p style={{ fontSize: '0.86rem', margin: 0, color: 'var(--text-muted)', lineHeight: 1.6 }}>10 clinically validated questions scored by our 8-model ensemble with 91.4% ROC-AUC.</p>
                        </div>
                      </div>
                    </div>

                    {/* Clinical Guidelines Accordion */}
                    <div className="accordion-container" style={{ maxWidth: '100%' }}>
                      <h3 style={{ color: 'var(--text-main)', marginBottom: '1.25rem', fontSize: '1rem', fontWeight: 600, paddingBottom: '0.5rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Heart size={16} style={{ color: 'var(--primary-glow)' }} /> Clinical Guidelines
                      </h3>
                      <div className={`accordion-item ${activeAccordion === 0 ? 'active' : ''}`}>
                        <button className="accordion-header" onClick={() => toggleAccordion(0)}>
                          <span style={{ display: 'flex', alignItems: 'center' }}><Sparkles size={16} className="mr-2" style={{ color: 'var(--primary-glow)' }} /> Common Traits</span>
                          <ChevronDown size={18} className="accordion-icon" />
                        </button>
                        <div className="accordion-content"><p>Traits include intense focus on specific interests, adherence to routines, sensory sensitivities, and differing approaches to social interactions.</p></div>
                      </div>
                      <div className={`accordion-item ${activeAccordion === 1 ? 'active' : ''}`}>
                        <button className="accordion-header" onClick={() => toggleAccordion(1)}>
                          <span style={{ display: 'flex', alignItems: 'center' }}><LineChart size={16} className="mr-2" style={{ color: 'var(--primary-glow)' }} /> The Spectrum Explained</span>
                          <ChevronDown size={18} className="accordion-icon" />
                        </button>
                        <div className="accordion-content"><p>Autism is a spectrum. Support needs range from highly independent to requiring substantial daily assistance.</p></div>
                      </div>
                      <div className={`accordion-item ${activeAccordion === 2 ? 'active' : ''}`}>
                        <button className="accordion-header" onClick={() => toggleAccordion(2)}>
                          <span style={{ display: 'flex', alignItems: 'center' }}><Heart size={16} className="mr-2" style={{ color: 'var(--primary-glow)' }} /> Why Detection Matters</span>
                          <ChevronDown size={18} className="accordion-icon" />
                        </button>
                        <div className="accordion-content"><p>Early screening leads to timely understanding and professional support interventions that significantly improve long-term outcomes.</p></div>
                      </div>
                    </div>

                  </div>
                )}

                {step !== 0 && (
                  <div className="assessment-layout-wrapper animate-fade-in">
                    {/* Left Sidebar Panel */}
                    <div className="assessment-sidebar-panel">
                      <div className="sleek-stepper">
                        <div className={`stepper-item ${step > 1 ? 'completed' : step === 1 ? 'active' : ''}`}>
                          <div className="stepper-icon">
                            {step > 1 ? <ShieldCheck size={16} /> : <FileText size={16} />}
                          </div>
                          <div className="stepper-details">
                            <h4>1. Questionnaire</h4>
                            <p>{step === 1 ? `Question ${currentQIndex + 1} of 10` : 'Completed'}</p>
                          </div>
                        </div>
                        <div className={`stepper-item ${step > 2 ? 'completed' : step === 2 ? 'active' : ''}`}>
                          <div className="stepper-icon">
                            {step > 2 ? <ShieldCheck size={16} /> : <User size={16} />}
                          </div>
                          <div className="stepper-details">
                            <h4>2. Demographics</h4>
                            <p>{step === 2 ? 'Clinical validation' : step > 2 ? 'Completed' : 'Pending'}</p>
                          </div>
                        </div>
                        <div className={`stepper-item ${result ? 'active' : ''}`}>
                          <div className="stepper-icon">
                            <Brain size={16} />
                          </div>
                          <div className="stepper-details">
                            <h4>3. ML Report</h4>
                            <p>Pending assessment</p>
                          </div>
                        </div>
                      </div>

                      <div className="sidebar-info-card">
                        <h3>
                          <Brain size={16} style={{ color: 'var(--primary-glow)' }} />
                          {step === 1 ? getDomainCategory(currentQIndex) : 'Demographic Covariates'}
                        </h3>
                        <p>
                          {step === 1
                            ? getDomainDescription(currentQIndex)
                            : 'Demographic factors and developmental history serve as priors. Combined with AQ-10 responses, they refine the stacking classifier\'s clinical context.'}
                        </p>
                      </div>
                    </div>

                    {/* Right Main Content */}
                    <div className="assessment-main-content">
                      <div className="glass-panel" style={{ position: 'relative', minHeight: '350px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>

                        {step === 1 && (
                          <div className="question-wizard animate-fade-in" key={currentQIndex}>
                            <div className="progress-bar-container">
                              <div className="progress-bar-fill" style={{ width: `${((currentQIndex + 1) / 10) * 100}%` }}></div>
                            </div>

                            <div className="wizard-header-sleek">
                              <span className="wizard-badge">Question {currentQIndex + 1} of 10</span>
                              <span className="wizard-est-time">Est. 1 min remaining</span>
                            </div>

                            <div className="question-box-card">
                              <div className="quote-icon">“</div>
                              <h2 className="wizard-question-text">
                                {AQ10_QUESTIONS[currentQIndex].text}
                              </h2>
                            </div>

                            <div className="wizard-options-grid">
                              <button
                                type="button"
                                className={`wizard-option-card opt-agree ${formData[AQ10_QUESTIONS[currentQIndex].id] === 'agree' ? 'selected' : ''}`}
                                onClick={() => handleQuestionAnswer('agree')}
                              >
                                <div className="option-indicator"></div>
                                <div className="option-content">
                                  <span className="option-title">Agree</span>
                                  <span className="option-desc">Highly descriptive of my behavior</span>
                                </div>
                              </button>

                              <button
                                type="button"
                                className={`wizard-option-card opt-slightly-agree ${formData[AQ10_QUESTIONS[currentQIndex].id] === 'slightly_agree' ? 'selected' : ''}`}
                                onClick={() => handleQuestionAnswer('slightly_agree')}
                              >
                                <div className="option-indicator"></div>
                                <div className="option-content">
                                  <span className="option-title">Slightly Agree</span>
                                  <span className="option-desc">Somewhat matches my behavior</span>
                                </div>
                              </button>

                              <button
                                type="button"
                                className={`wizard-option-card opt-slightly-disagree ${formData[AQ10_QUESTIONS[currentQIndex].id] === 'slightly_disagree' ? 'selected' : ''}`}
                                onClick={() => handleQuestionAnswer('slightly_disagree')}
                              >
                                <div className="option-indicator"></div>
                                <div className="option-content">
                                  <span className="option-title">Slightly Disagree</span>
                                  <span className="option-desc">Rarely matches my behavior</span>
                                </div>
                              </button>

                              <button
                                type="button"
                                className={`wizard-option-card opt-disagree ${formData[AQ10_QUESTIONS[currentQIndex].id] === 'disagree' ? 'selected' : ''}`}
                                onClick={() => handleQuestionAnswer('disagree')}
                              >
                                <div className="option-indicator"></div>
                                <div className="option-content">
                                  <span className="option-title">Disagree</span>
                                  <span className="option-desc">Does not describe my behavior</span>
                                </div>
                              </button>
                            </div>

                            <div className="wizard-footer">
                              {currentQIndex > 0 ? (
                                <button type="button" className="btn-icon" onClick={handlePrevQuestion}>
                                  <ArrowLeft size={18} className="mr-1" /> Previous
                                </button>
                              ) : (
                                <button type="button" className="btn-icon" onClick={() => setStep(0)}>
                                  <ArrowLeft size={18} className="mr-1" /> Cancel
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {step === 2 && (
                          <div className="question-wizard animate-fade-in" style={{ paddingBottom: 0 }}>
                            <div className="progress-bar-container">
                              <div className="progress-bar-fill" style={{ width: '100%' }}></div>
                            </div>

                            <div className="wizard-header-sleek">
                              <span className="wizard-badge">Step 2: Demographics</span>
                              <span className="wizard-est-time">Clinical validation factors</span>
                            </div>

                            <div className="question-box-card" style={{ textAlign: 'left', padding: '2.5rem' }}>
                              <form onSubmit={handleSubmit}>
                                <div className="grid-2-col">

                                  <div className="form-group">
                                    <label className="form-label">Age</label>
                                    <div className="form-group-wrapper">
                                      <User className="form-group-icon" size={16} />
                                      <input
                                        type="number" name="age" value={formData.age} onChange={handleChange}
                                        className="form-input form-input-sleek" min="1" max="100"
                                      />
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Gender</label>
                                    <div className="form-group-wrapper">
                                      <User className="form-group-icon" size={16} />
                                      <select name="gender" value={formData.gender} onChange={handleChange} className="form-select form-select-sleek">
                                        {options?.gender ? options.gender.map(opt => (
                                          <option key={opt} value={opt}>
                                            {opt === 'f' ? 'Female' : opt === 'm' ? 'Male' : opt.charAt(0).toUpperCase() + opt.slice(1)}
                                          </option>
                                        )) : (
                                          <><option value="f">Female</option><option value="m">Male</option></>
                                        )}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Ethnicity</label>
                                    <div className="form-group-wrapper">
                                      <Users className="form-group-icon" size={16} />
                                      <select name="ethnicity" value={formData.ethnicity} onChange={handleChange} className="form-select form-select-sleek">
                                        {options?.ethnicity ? options.ethnicity.map(opt => (
                                          <option key={opt} value={opt}>
                                            {opt.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                                          </option>
                                        )) : (
                                          <option value="White-European">White-European</option>
                                        )}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Country of Residence</label>
                                    <div className="form-group-wrapper">
                                      <Globe className="form-group-icon" size={16} />
                                      <select name="contry_of_res" value={formData.contry_of_res} onChange={handleChange} className="form-select form-select-sleek">
                                        {options?.contry_of_res ? options.contry_of_res.map(opt => (
                                          <option key={opt} value={opt}>
                                            {opt.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                                          </option>
                                        )) : (
                                          <option value="United States">United States</option>
                                        )}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Born with Jaundice?</label>
                                    <div className="form-group-wrapper">
                                      <Activity className="form-group-icon" size={16} />
                                      <select name="jaundice" value={formData.jaundice} onChange={handleChange} className="form-select form-select-sleek">
                                        <option value="no">No</option>
                                        <option value="yes">Yes</option>
                                      </select>
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Family History of PDD (Autism)?</label>
                                    <div className="form-group-wrapper">
                                      <Brain className="form-group-icon" size={16} />
                                      <select name="austim" value={formData.austim} onChange={handleChange} className="form-select form-select-sleek">
                                        <option value="no">No</option>
                                        <option value="yes">Yes</option>
                                      </select>
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Used Screening App Before?</label>
                                    <div className="form-group-wrapper">
                                      <LayoutDashboard className="form-group-icon" size={16} />
                                      <select name="used_app_before" value={formData.used_app_before} onChange={handleChange} className="form-select form-select-sleek">
                                        <option value="no">No</option>
                                        <option value="yes">Yes</option>
                                      </select>
                                    </div>
                                  </div>

                                  <div className="form-group">
                                    <label className="form-label">Relation to Patient</label>
                                    <div className="form-group-wrapper">
                                      <Users className="form-group-icon" size={16} />
                                      <select name="relation" value={formData.relation} onChange={handleChange} className="form-select form-select-sleek">
                                        {options?.relation ? options.relation.map(opt => (
                                          <option key={opt} value={opt}>
                                            {opt.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                                          </option>
                                        )) : (
                                          <option value="Self">Self</option>
                                        )}
                                      </select>
                                    </div>
                                  </div>

                                  {/* Patient name field — visible only when relation is not Self */}
                                  {formData.relation !== 'Self' && (
                                    <div className="form-group" style={{ animation: 'fadeIn 0.25s ease' }}>
                                      <label className="form-label">
                                        Patient Name
                                        <span style={{ marginLeft: '0.4rem', fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>({formData.relation})</span>
                                      </label>
                                      <div className="form-group-wrapper">
                                        <Users className="form-group-icon" size={16} />
                                        <input
                                          type="text"
                                          name="patient_name"
                                          value={formData.patient_name}
                                          onChange={handleChange}
                                          className="form-select form-select-sleek"
                                          placeholder={`Enter patient's full name…`}
                                          style={{ background: 'none', border: 'none', outline: 'none', width: '100%', color: 'var(--text-main)', fontSize: '0.93rem' }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>

                                <div className="wizard-footer" style={{ marginTop: '2.5rem' }}>
                                  <button type="button" className="btn-icon" onClick={() => { setStep(1); setCurrentQIndex(9); }}>
                                    <ArrowLeft size={18} className="mr-1" /> Back to Questions
                                  </button>
                                  <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: 'auto', padding: '0.8rem 1.5rem' }}>
                                    {loading ? <><span className="spinner"></span> Analyzing...</> : <><ShieldCheck className="mr-2" /> Get Prediction</>}
                                  </button>
                                </div>
                              </form>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="assessment-layout-wrapper animate-fade-in">
                {/* Left Sidebar Panel */}
                <div className="assessment-sidebar-panel">
                  <div className="sleek-stepper">
                    <div className="stepper-item completed">
                      <div className="stepper-icon">
                        <ShieldCheck size={16} />
                      </div>
                      <div className="stepper-details">
                        <h4>1. Questionnaire</h4>
                        <p>Completed</p>
                      </div>
                    </div>
                    <div className="stepper-item completed">
                      <div className="stepper-icon">
                        <ShieldCheck size={16} />
                      </div>
                      <div className="stepper-details">
                        <h4>2. Demographics</h4>
                        <p>Completed</p>
                      </div>
                    </div>
                    <div className="stepper-item active">
                      <div className="stepper-icon">
                        <Brain size={16} />
                      </div>
                      <div className="stepper-details">
                        <h4>3. ML Report</h4>
                        <p>Report Generated</p>
                      </div>
                    </div>
                  </div>

                  <div className="sidebar-info-card">
                    <h3>
                      <Brain size={16} style={{ color: 'var(--primary-glow)' }} />
                      Stacking Classifier
                    </h3>
                    <p>
                      An advanced Stacking Ensemble Classifier evaluates your responses. It combines predictions from XGBoost, Random Forest, Extra Trees, Gradient Boosting, and Support Vector Machines, with a Logistic Regression meta-learner determining the final clinical indication confidence.
                    </p>
                  </div>
                </div>

                {/* Right Main Content */}
                <div className="assessment-main-content">
                  <div className="wizard-header-sleek" style={{ marginTop: 0 }}>
                    <span className="wizard-badge">Assessment Concluded</span>
                    <span className="wizard-est-time">Ensemble ML Diagnostic Report</span>
                  </div>

                  <div className={`question-box-card result-clinical-card ${result.prediction === 1 ? 'result-high' : 'result-low'}`} style={{ padding: '3.5rem 2.5rem' }}>
                    <h2 style={{ marginBottom: '2rem', fontSize: '2rem', fontFamily: 'Outfit, sans-serif' }}>Screening Complete</h2>

                    <div className="radial-progress-container">
                      <svg className="radial-progress-circle" viewBox="0 0 100 100">
                        <circle className="radial-progress-bg" cx="50" cy="50" r="45" />
                        <circle
                          className="radial-progress-fill"
                          cx="50" cy="50" r="45"
                          style={{ strokeDasharray: `${result.confidence * 283} 283` }}
                        />
                      </svg>
                      <div className="radial-progress-text">
                        {Math.round(result.confidence * 100)}%
                      </div>
                    </div>

                    <div style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontWeight: '500', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Confidence Score</div>

                    {result.prediction === 1 ? (
                      <div>
                        <div className="status-badge badge-high" style={{ margin: '1rem 0 2rem' }}>Positive Indicator</div>
                        <p style={{ maxWidth: '600px', margin: '0 auto 2.5rem', color: '#cbd5e1', lineHeight: 1.7, fontSize: '1.05rem' }}>
                          The ensemble model indicates traits consistent with ASD. This is a screening tool, not a diagnostic test. Please consult a healthcare professional for a formal evaluation.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <div className="status-badge badge-low" style={{ margin: '1rem 0 2rem' }}>Negative Indicator</div>
                        <p style={{ maxWidth: '600px', margin: '0 auto 2.5rem', color: '#cbd5e1', lineHeight: 1.7, fontSize: '1.05rem' }}>
                          The ensemble model indicates a low likelihood of traits consistent with ASD. Remember this is only a screening tool.
                        </p>
                      </div>
                    )}

                    {/* Visual breakdown graph */}
                    <div className="result-visualization-box">
                      <h3 className="visual-section-title">
                        <Activity size={18} style={{ color: 'var(--primary-glow)' }} />
                        Clinical Likelihood Distribution
                      </h3>

                      <div className="bar-chart-container">
                        {/* Y-Axis Grid Lines */}
                        <div className="chart-grid-lines">
                          <div className="grid-line" data-label="100%"></div>
                          <div className="grid-line" data-label="75%"></div>
                          <div className="grid-line" data-label="50%"></div>
                          <div className="grid-line" data-label="25%"></div>
                          <div className="grid-line" data-label="0%"></div>
                        </div>

                        {/* Bars wrapper */}
                        <div className="chart-bars-wrapper">
                          <div className="chart-bar-column">
                            <div className="chart-bar-fill nt-bar" style={{ height: `${(result.probabilities ? result.probabilities[0] : (1 - result.confidence)) * 100}%` }}>
                              <span className="chart-bar-value">{Math.round((result.probabilities ? result.probabilities[0] : (1 - result.confidence)) * 100)}%</span>
                            </div>
                            <span className="chart-bar-label">Neurotypical Likelihood</span>
                          </div>

                          <div className="chart-bar-column">
                            <div className="chart-bar-fill asd-bar" style={{ height: `${(result.probabilities ? result.probabilities[1] : result.confidence) * 100}%` }}>
                              <span className="chart-bar-value">{Math.round((result.probabilities ? result.probabilities[1] : result.confidence) * 100)}%</span>
                            </div>
                            <span className="chart-bar-label">ASD Likelihood</span>
                          </div>
                        </div>
                      </div>

                      <h3 className="visual-section-title" style={{ marginTop: '3.5rem' }}>
                        <Brain size={18} style={{ color: 'var(--primary-glow)' }} />
                        Screening Trait Grid Breakdown
                      </h3>
                      <p className="visual-section-desc">Analysis of how each questionnaire response contributed to the screening result</p>

                      <div className="trait-visual-grid">
                        {AQ10_QUESTIONS.map((q, idx) => {
                          const val = formData[q.id];
                          const binaryScore = mapResponseToBinary(q.id, val);
                          const isPositiveContribution = binaryScore === '1';

                          const rawMap = {
                            'agree': 'Agree',
                            'slightly_agree': 'Slightly Agree',
                            'slightly_disagree': 'Slightly Disagree',
                            'disagree': 'Disagree'
                          };
                          const friendlyChoice = rawMap[val] || 'Unanswered';

                          return (
                            <div key={q.id} className={`trait-grid-card ${isPositiveContribution ? 'contrib-asd' : 'contrib-nt'}`}>
                              <div className="trait-card-header">
                                <span className="trait-index">Q{idx + 1}</span>
                                <span className={`trait-score-badge ${isPositiveContribution ? 'badge-asd' : 'badge-nt'}`}>
                                  {isPositiveContribution ? '+1 Score' : '0 Score'}
                                </span>
                              </div>
                              <p className="trait-question-snippet">{q.text}</p>
                              <div className="trait-user-answer">
                                <span>Response:</span>
                                <strong>{friendlyChoice}</strong>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '3.5rem', maxWidth: '600px', marginLeft: 'auto', marginRight: 'auto', flexWrap: 'wrap' }}>
                      <button onClick={resetForm} className="btn btn-icon" style={{ margin: 0, flex: 1, minWidth: '130px' }}>
                        <ArrowLeft className="mr-2" size={18} /> Dashboard
                      </button>

                      <button
                        onClick={() => setSelectedReport({
                          id: 'LATEST',
                          prediction: result.prediction,
                          confidence: result.confidence,
                          timestamp: new Date().toISOString(),
                          input_data: formData
                        })}
                        className="btn"
                        style={{
                          margin: 0, flex: 1, minWidth: '130px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.4)', color: 'var(--success-color)'
                        }}
                      >
                        <FileText className="mr-2" size={18} /> View Report
                      </button>

                      <button onClick={retakeTest} className="btn btn-primary" style={{ margin: 0, padding: '0.8rem 1.5rem', flex: 1, minWidth: '130px' }}>
                        <RotateCcw className="mr-2" size={18} /> Test Again
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* REPORT MODAL */}
      {selectedReport && (
        <div className="report-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', overflowY: 'auto' }}>
          <div className="report-modal-content" style={{ backgroundColor: 'white', borderRadius: '12px', width: '100%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
            <div style={{ position: 'sticky', top: 0, background: '#f8fafc', padding: '15px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
              <h3 style={{ margin: 0, color: '#0f172a' }}>Clinical Report</h3>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={handleDownloadReport} className="btn" style={{ margin: 0, padding: '0.5rem 1rem', background: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <Download size={14} /> Download PDF
                </button>
                <button onClick={() => setSelectedReport(null)} className="btn btn-icon" style={{ margin: 0, background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '6px', padding: '0.5rem', cursor: 'pointer' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div id="clinical-report-content" style={{ padding: '40px', fontFamily: 'Helvetica, sans-serif', color: '#1e293b', background: 'white' }}>
              <div style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '20px', marginBottom: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                  <h1 style={{ color: '#4f46e5', margin: '0 0 10px 0', fontSize: '28px' }}>ASD Screening Report</h1>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>Clinical Diagnostic Portal</p>
                </div>
                <div style={{ textAlign: 'right', color: '#64748b', fontSize: '14px' }}>
                  <p style={{ margin: '0 0 5px 0' }}><strong>Date:</strong> {new Date(selectedReport.timestamp).toLocaleDateString()}</p>
                  <p style={{ margin: 0 }}><strong>Time:</strong> {new Date(selectedReport.timestamp).toLocaleTimeString()}</p>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '8px', marginBottom: '30px', display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ margin: '0 0 5px 0', color: '#64748b', fontSize: '12px', textTransform: 'uppercase' }}>Patient Name</p>
                  <p style={{ margin: 0, fontWeight: 'bold', fontSize: '16px' }}>{username}</p>
                </div>
                <div>
                  <p style={{ margin: '0 0 5px 0', color: '#64748b', fontSize: '12px', textTransform: 'uppercase' }}>Report ID</p>
                  <p style={{ margin: 0, fontWeight: 'bold', fontSize: '16px' }}>#DIAG-{selectedReport.id}</p>
                </div>
              </div>

              <h2 style={{ fontSize: '18px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', marginBottom: '20px' }}>Screening Result</h2>

              <div style={{ background: selectedReport.prediction === 1 ? '#fef2f2' : '#ecfdf5', borderLeft: `4px solid ${selectedReport.prediction === 1 ? '#ef4444' : '#10b981'}`, padding: '20px', marginBottom: '30px', borderRadius: '0 8px 8px 0' }}>
                <h3 style={{ margin: '0 0 10px 0', color: selectedReport.prediction === 1 ? '#ef4444' : '#10b981', fontSize: '20px' }}>
                  {selectedReport.prediction === 1 ? 'Positive Indicator for ASD Traits' : 'Negative Indicator (Low likelihood of ASD Traits)'}
                </h3>
                <p style={{ margin: 0, color: '#334155' }}><strong>Ensemble Confidence Score:</strong> {Math.round(selectedReport.confidence * 100)}%</p>
              </div>

              <h2 style={{ fontSize: '18px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', marginBottom: '20px' }}>Input Data Breakdown</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', fontSize: '14px', marginBottom: '40px' }}>
                {Object.entries(selectedReport.input_data || {}).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '5px', borderBottom: '1px dashed #cbd5e1' }}>
                    <span style={{ color: '#64748b' }}>{formatReportKey(k)}:</span>
                    <span style={{ fontWeight: 500 }}>{formatReportValue(k, v)}</span>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '50px', paddingTop: '20px', borderTop: '1px solid #e2e8f0', fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>
                <p style={{ margin: 0 }}><strong>Disclaimer:</strong> This document is generated by an automated ensemble machine learning model.</p>
                <p style={{ margin: '5px 0 0 0' }}>It serves as a preliminary screening tool and does not constitute a formal clinical diagnosis.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default App
