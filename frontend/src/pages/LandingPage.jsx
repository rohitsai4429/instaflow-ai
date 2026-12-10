import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Camera, Check, Command,
  Menu, MessageCircle, Moon, Send, ShieldCheck, Sparkles, Sun, Users, X, Zap
} from 'lucide-react'
import {
  motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform
} from 'framer-motion'
import './LandingPage.css'

const MotionLink = motion.create(Link)
const springConfig = { stiffness: 140, damping: 22, mass: 0.5 }
const workspaceEntry = '/connect?next=%2Fworkspace'

function readLandingTheme() {
  try {
    return window.localStorage.getItem('instaflow-theme') || 'dark'
  } catch {
    return 'dark'
  }
}

function Reveal({ children, className = '', delay = 0 }) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: reduceMotion ? 0 : 0.6, delay }}
    >
      {children}
    </motion.div>
  )
}

function Spotlight() {
  const cursorX = useMotionValue(-900)
  const cursorY = useMotionValue(-900)
  const smoothX = useSpring(cursorX, { stiffness: 42, damping: 20 })
  const smoothY = useSpring(cursorY, { stiffness: 42, damping: 20 })
  const background = useMotionTemplate`radial-gradient(520px circle at ${smoothX}px ${smoothY}px, rgba(173, 79, 255, 0.14), transparent 78%)`

  useEffect(() => {
    const trackPointer = event => {
      cursorX.set(event.clientX)
      cursorY.set(event.clientY)
    }
    window.addEventListener('pointermove', trackPointer, { passive: true })
    return () => window.removeEventListener('pointermove', trackPointer)
  }, [cursorX, cursorY])

  return <motion.div className="landing-spotlight" style={{ background }} aria-hidden="true" />
}

function MagneticLink({ to, children, className = '' }) {
  const reduceMotion = useReducedMotion()
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const x = useSpring(rawX, springConfig)
  const y = useSpring(rawY, springConfig)

  function moveButton(event) {
    if (reduceMotion) return
    const bounds = event.currentTarget.getBoundingClientRect()
    rawX.set((event.clientX - bounds.left - bounds.width / 2) * 0.16)
    rawY.set((event.clientY - bounds.top - bounds.height / 2) * 0.16)
  }

  function resetButton() {
    rawX.set(0)
    rawY.set(0)
  }

  return (
    <motion.div className="magnetic-wrap" style={{ x, y }} onPointerMove={moveButton} onPointerLeave={resetButton}>
      <MotionLink to={to} className={className}>
        {children}
      </MotionLink>
    </motion.div>
  )
}

function HeroScene() {
  const reduceMotion = useReducedMotion()
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [8, -8]), springConfig)
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-10, 10]), springConfig)

  function tiltScene(event) {
    if (reduceMotion || event.pointerType === 'touch') return
    const bounds = event.currentTarget.getBoundingClientRect()
    pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5)
    pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5)
  }

  function resetScene() {
    pointerX.set(0)
    pointerY.set(0)
  }

  return (
    <div className="hero-scene" onPointerMove={tiltScene} onPointerLeave={resetScene} aria-label="Comment-to-DM automation preview">
      <div className="scene-glow scene-glow-one" />
      <div className="scene-glow scene-glow-two" />
      <motion.div className="scene-stage" style={{ rotateX, rotateY, transformPerspective: 1100 }}>
        <motion.div
          className="scene-orbit"
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
        />
        <div className="scene-prism" aria-hidden="true">
          <div className="prism-face prism-face-left" />
          <div className="prism-face prism-face-right" />
          <div className="prism-face prism-face-top" />
          <div className="prism-core"><Camera size={27} strokeWidth={1.6} /></div>
        </div>
        <motion.div
          className="hero-float-card comment-preview"
          animate={reduceMotion ? undefined : { y: [0, -9, 0], rotate: [-4, -2.5, -4] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="preview-card-top">
            <span className="preview-avatar">M</span>
            <span><strong>@maya.creates</strong><small>on your latest post</small></span>
            <span className="preview-live-dot" />
          </div>
          <p>These are gorgeous! Can you send me the link?</p>
          <span className="comment-trigger"><Zap size={12} fill="currentColor" /> Comment contains <b>LINK</b></span>
        </motion.div>
        <motion.div
          className="hero-float-card dm-preview"
          animate={reduceMotion ? undefined : { y: [0, 8, 0], rotate: [3, 4.5, 3] }}
          transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        >
          <div className="dm-preview-head"><span className="dm-icon"><Send size={14} /></span><span><strong>Personal DM draft ready</strong><small>demo preview · not sent</small></span><Check size={15} className="dm-check" /></div>
          <p>Hey Maya! So happy you love it. Here is the collection you asked for:</p>
          <div className="dm-product">
            <div className="product-art"><Sparkles size={18} /></div>
            <span><strong>The Sunday Edit</strong><small>Shop the new collection</small></span>
            <ArrowUpRight size={14} />
          </div>
        </motion.div>
        <motion.div className="orbit-chip chip-one" animate={reduceMotion ? undefined : { y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity }}>
          <MessageCircle size={14} /> <span>Comment detected</span>
        </motion.div>
        <motion.div className="orbit-chip chip-two" animate={reduceMotion ? undefined : { y: [0, 6, 0] }} transition={{ duration: 4.7, repeat: Infinity }}>
          <Sparkles size={14} /> <span>Lead qualified</span>
        </motion.div>
        <div className="scene-caption"><span className="scene-caption-pulse" /> Your next customer, already in motion</div>
      </motion.div>
    </div>
  )
}

function TiltCard({ children, className = '' }) {
  const reduceMotion = useReducedMotion()
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [7, -7]), springConfig)
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-7, 7]), springConfig)

  function moveCard(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - bounds.left
    const y = event.clientY - bounds.top
    event.currentTarget.style.setProperty('--card-spot-x', `${x}px`)
    event.currentTarget.style.setProperty('--card-spot-y', `${y}px`)
    if (reduceMotion || event.pointerType === 'touch') return
    pointerX.set(x / bounds.width - 0.5)
    pointerY.set(y / bounds.height - 0.5)
  }

  function resetCard(event) {
    pointerX.set(0)
    pointerY.set(0)
    event.currentTarget.style.setProperty('--card-spot-x', '50%')
    event.currentTarget.style.setProperty('--card-spot-y', '50%')
  }

  return (
    <motion.article
      className={`feature-card ${className}`}
      onPointerMove={moveCard}
      onPointerLeave={resetCard}
      style={{ rotateX, rotateY, transformPerspective: 950, transformStyle: 'preserve-3d' }}
    >
      {children}
    </motion.article>
  )
}

function FlowVisualizer() {
  const reduceMotion = useReducedMotion()
  return (
    <div className="flow-visual" aria-label="Demo flow: a comment trigger qualifies a lead and prepares a direct-message draft. It does not send to Instagram.">
      <svg className="flow-svg" viewBox="0 0 900 250" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="flow-gradient" x1="0" x2="1">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="52%" stopColor="#d946ef" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
          <filter id="flow-blur"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        <path className="flow-line-glow" d="M 150 126 C 295 126 360 126 450 126 S 605 126 750 126" />
        <motion.path
          className="flow-line"
          d="M 150 126 C 295 126 360 126 450 126 S 605 126 750 126"
          stroke="url(#flow-gradient)"
          animate={reduceMotion ? undefined : { strokeDashoffset: [0, -92] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
        />
        {!reduceMotion && (
          <motion.circle
            r="5"
            fill="#fff"
            filter="url(#flow-blur)"
            animate={{ cx: [150, 450, 750], cy: [126, 112, 126], opacity: [0, 1, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
          />
        )}
      </svg>
      <div className="flow-step flow-step-trigger">
        <span className="flow-step-icon trigger-icon"><MessageCircle size={17} /></span>
        <span className="flow-step-label">TRIGGER</span>
        <strong>Someone comments</strong>
        <div className="flow-comment">This is perfect! <b>LINK</b></div>
        <small>On your Instagram post</small>
      </div>
      <div className="flow-step flow-step-qualify">
        <span className="flow-step-icon qualify-icon"><Sparkles size={17} /></span>
        <span className="flow-step-label">SMART FILTER</span>
        <strong>AI spots buying intent</strong>
        <div className="qualify-tags"><span><Check size={11} /> Interested</span><span><Check size={11} /> Product match</span></div>
      </div>
      <div className="flow-step flow-step-action">
        <span className="flow-step-icon action-icon"><Send size={17} /></span>
        <span className="flow-step-label">ACTION</span>
        <strong>Prepare a personal DM</strong>
        <div className="flow-product">
          <div className="flow-product-art"><Sparkles size={15} /></div>
          <span><b>Product details</b><small>Ready when you are</small></span>
        </div>
        <small>Helpful, instant, on-brand</small>
      </div>
    </div>
  )
}

function LandingPage() {
  const [theme, setTheme] = useState(readLandingTheme)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    try {
      window.localStorage.setItem('instaflow-theme', theme)
    } catch {
      // Theme still works for the current page if storage is unavailable.
    }
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    const closeOnEscape = event => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])

  const navClass = menuOpen ? 'landing-nav-links is-open' : 'landing-nav-links'

  return (
    <div className="landing-page" data-theme={theme}>
      <Spotlight />
      <header className="landing-header">
        <Link to="/" className="landing-brand" aria-label="InstaFlow home">
          <span className="landing-brand-mark"><Camera size={19} /></span>
          <span>InstaFlow<span className="brand-ai">AI</span></span>
        </Link>
        <nav className={navClass} aria-label="Main navigation">
          <a href="#features" onClick={() => setMenuOpen(false)}>Platform</a>
          <a href="#flow" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#why-instaflow" onClick={() => setMenuOpen(false)}>Why InstaFlow</a>
          <Link className="mobile-workspace-link" to={workspaceEntry} onClick={() => setMenuOpen(false)}>Open workspace <ArrowUpRight size={15} /></Link>
        </nav>
        <div className="landing-header-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <Link to={workspaceEntry} className="header-signin">Open workspace <ArrowUpRight size={15} /></Link>
          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMenuOpen(open => !open)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <Reveal>
              <div className="hero-kicker"><span className="kicker-spark"><Sparkles size={13} /></span> THE HUMAN SIDE OF AUTOMATION <span className="kicker-divider" /> BUILT FOR INSTAGRAM</div>
              <h1>Turn comments into <span className="gradient-ink">conversations</span> that convert.</h1>
              <p className="hero-description">Make every comment the start of something. Design a flow that recognizes buying intent, prepares a timely DM, and helps your team follow up with care.</p>
              <div className="hero-actions">
                <MagneticLink to={workspaceEntry} className="button-primary">
                  Build your first flow <ArrowRight size={17} />
                </MagneticLink>
                <a className="button-secondary" href="#flow"><span className="play-icon"><ArrowDownRight size={15} /></span> See how it works</a>
              </div>
              <div className="hero-reassurance"><ShieldCheck size={15} /><span>Human-approved when you want it. Always on-brand.</span></div>
            </Reveal>
          </div>
          <Reveal className="hero-visual-reveal" delay={0.12}>
            <HeroScene />
          </Reveal>
          <div className="hero-bottom-line"><span /> Designed for conversations, not spam <span /></div>
        </section>

        <section className="proof-strip" id="why-instaflow">
          <p>YOUR INSTAGRAM, WITH A LITTLE MORE MOMENTUM</p>
          <div className="proof-items">
            <span><MessageCircle size={15} /> Replies that feel personal</span>
            <span><Zap size={15} /> Less time in the inbox</span>
            <span><Users size={15} /> More context for your team</span>
            <span><ShieldCheck size={15} /> You stay in control</span>
          </div>
        </section>

        <section className="landing-section features-section" id="features">
          <Reveal className="section-heading">
            <span className="section-eyebrow">ONE WORKFLOW. MORE WARM LEADS.</span>
            <h2>Small moments. <span className="gradient-ink">Meaningful growth.</span></h2>
            <p>Turn the signals your audience already gives you into thoughtful, timely next steps.</p>
          </Reveal>
          <div className="feature-grid">
            <Reveal className="feature-reveal feature-reveal-large">
              <TiltCard className="feature-card-large">
                <div className="feature-topline"><span className="feature-icon feature-icon-pink"><MessageCircle size={18} /></span><span className="feature-chip">01 / ENGAGE</span></div>
                <h3>Comment-to-DM triggers</h3>
                <p>Reply to intent, not just keywords. Prepare a helpful DM when someone asks for a link, a price, or the next step.</p>
                <div className="feature-comment-demo">
                  <span className="mini-avatar avatar-coral">J</span>
                  <span className="mini-comment"><small>@jules.rose commented</small><b>Could you send me the details?</b></span>
                  <span className="mini-arrow"><ArrowRight size={15} /></span>
                  <span className="mini-dm"><Send size={13} /> DM ready</span>
                </div>
                <div className="card-sheen" />
              </TiltCard>
            </Reveal>
            <Reveal className="feature-reveal" delay={0.08}>
              <TiltCard className="feature-card-story">
                <div className="feature-topline">                <span className="feature-icon feature-icon-orange"><Camera size={18} /></span><span className="feature-chip">02 / STORIES</span></div>
                <h3>Story mention auto-reply</h3>
                <p>Thank people for the share, keep the conversation going, and bring new mentions into one calm place.</p>
                <div className="story-demo">
                  <div className="story-ring"><span className="story-avatar">S</span></div>
                  <div className="story-message"><small>NEW STORY MENTION</small><b>@sarah tagged your brand</b><span>“This made my morning ✨”</span></div>
                  <span className="story-reply"><Check size={12} /> Thanked</span>
                </div>
                <div className="card-sheen" />
              </TiltCard>
            </Reveal>
            <Reveal className="feature-reveal" delay={0.13}>
              <TiltCard className="feature-card-leads">
                <div className="feature-topline"><span className="feature-icon feature-icon-purple"><Users size={18} /></span><span className="feature-chip">03 / QUALIFY</span></div>
                <h3>AI lead qualification</h3>
                <p>Understand what people want and give your team the context to follow up with care.</p>
                <div className="lead-demo">
                  <div className="lead-demo-head"><span className="lead-avatar">AR</span><span><b>Alex Rivera</b><small>Interested in the starter set</small></span><span className="lead-score">Warm lead</span></div>
                  <div className="lead-signal"><span /><span /><span /><i>Engagement signals</i></div>
                  <div className="lead-tags"><span>Asked about pricing</span><span>Returning visitor</span></div>
                </div>
                <div className="card-sheen" />
              </TiltCard>
            </Reveal>
            <Reveal className="feature-reveal feature-reveal-wide" delay={0.18}>
              <TiltCard className="feature-card-analytics">
                <div className="feature-topline"><span className="feature-icon feature-icon-blue"><BarChart3 size={18} /></span><span className="feature-chip">04 / LEARN</span></div>
                <div className="analytics-copy"><h3>Real-time analytics</h3><p>See which conversations turn into action, so your next campaign gets smarter.</p></div>
                <div className="analytics-demo">
                  <div className="analytics-head"><span>Conversation activity</span><span className="live-indicator"><i /> LIVE</span></div>
                  <div className="analytics-values"><b>Good things are moving <small>this week</small></b><span>+ conversations</span></div>
                  <svg viewBox="0 0 380 96" preserveAspectRatio="none" role="img" aria-label="Illustrative rising activity line">
                    <defs><linearGradient id="analytics-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d946ef" stopOpacity=".28" /><stop offset="100%" stopColor="#d946ef" stopOpacity="0" /></linearGradient></defs>
                    <path d="M0 78 C28 75 28 56 60 62 S100 75 125 48 S168 62 190 44 S224 55 245 28 S284 45 306 23 S344 38 380 8 L380 96 L0 96Z" fill="url(#analytics-gradient)" />
                    <path d="M0 78 C28 75 28 56 60 62 S100 75 125 48 S168 62 190 44 S224 55 245 28 S284 45 306 23 S344 38 380 8" fill="none" stroke="#dc62e8" strokeWidth="2" />
                  </svg>
                  <div className="analytics-days"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
                </div>
                <div className="card-sheen" />
              </TiltCard>
            </Reveal>
          </div>
        </section>

        <section className="landing-section flow-section" id="flow">
          <Reveal className="section-heading flow-heading">
            <span className="section-eyebrow">FROM “HEY” TO “HERE YOU GO”</span>
            <h2>Set it once. <span className="gradient-ink">Show up every time.</span></h2>
            <p>A simple flow turns a comment into a useful, personal next step - without making your brand feel like a bot.</p>
          </Reveal>
          <Reveal>
            <div className="flow-panel">
              <div className="flow-panel-top"><span><span className="flow-live-dot" /> FLOW PREVIEW</span><span><Command size={13} /> YOUR RULES, YOUR VOICE</span></div>
              <FlowVisualizer />
              <div className="flow-panel-bottom"><span><Check size={14} /> You choose the trigger</span><span><Check size={14} /> Edit every message</span><span><Check size={14} /> Review sensitive replies</span></div>
            </div>
          </Reveal>
        </section>

        <section className="human-section">
          <Reveal className="human-card">
            <div className="human-art">
              <div className="human-orb orb-large" />
              <div className="human-orb orb-small" />
              <div className="human-message human-message-one"><span className="mini-avatar avatar-violet">A</span><span>That was so helpful, thank you!</span></div>
              <div className="human-message human-message-two"><span className="mini-avatar avatar-coral">I</span><span>Anytime. We are here if you need us.</span><Check size={13} /></div>
            </div>
            <div className="human-copy">
              <span className="section-eyebrow">AUTOMATION, WITH EMPATHY</span>
              <h2>More thoughtful replies.<br /><span className="gradient-ink">Less busywork.</span></h2>
              <p>Give your team breathing room without losing the small details that make a customer feel seen. Keep a human in the loop wherever it matters.</p>
              <a href="#features" className="text-link">Explore the platform <ArrowRight size={15} /></a>
            </div>
          </Reveal>
        </section>

        <section className="closing-section">
          <Reveal className="closing-card">
            <div className="closing-glow" />
            <span className="section-eyebrow">YOUR NEXT CUSTOMER IS ALREADY HERE</span>
            <h2>Make room for <span className="gradient-ink">better conversations.</span></h2>
            <p>Bring your comments, DMs, and follow-ups into one flow that feels like you.</p>
            <MagneticLink to={workspaceEntry} className="button-primary closing-button">
              Explore InstaFlow <ArrowRight size={17} />
            </MagneticLink>
            <span className="closing-note"><ShieldCheck size={14} /> Explore the demo workspace. Live Instagram delivery requires Meta integration.</span>
          </Reveal>
        </section>
      </main>

      <footer className="landing-footer">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark"><Camera size={17} /></span>
          <span>InstaFlow<span className="brand-ai">AI</span></span>
        </Link>
        <span>Make every conversation count.</span>
        <div className="landing-footer-links">
          <Link to="/privacy" className="footer-workspace">Privacy policy</Link>
          <Link to={workspaceEntry} className="footer-workspace">Open workspace <ArrowUpRight size={14} /></Link>
        </div>
      </footer>
    </div>
  )
}

export function ConnectPage() {
  const [theme, setTheme] = useState(readLandingTheme)
  const [showSetupNotice, setShowSetupNotice] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const requestedDestination = new URLSearchParams(location.search).get('next')
  const destination = requestedDestination === '/workspace' || requestedDestination?.startsWith('/workspace/')
    ? requestedDestination
    : '/workspace'

  useEffect(() => {
    try {
      window.localStorage.setItem('instaflow-theme', theme)
    } catch {
      // Theme still works for the current page if storage is unavailable.
    }
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  return (
    <div className="landing-page" data-theme={theme}>
      <Spotlight />
      <header className="landing-header">
        <Link to="/" className="landing-brand" aria-label="InstaFlow home">
          <span className="landing-brand-mark"><Camera size={19} /></span>
          <span>InstaFlow<span className="brand-ai">AI</span></span>
        </Link>
        <div className="landing-header-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <Link to="/" className="header-signin">Back to home <ArrowUpRight size={15} /></Link>
        </div>
      </header>

      <main className="connect-layout">
        <section className="connect-copy">
          <div className="hero-kicker"><span className="kicker-spark"><Camera size={13} /></span> YOUR WORKSPACE STARTS HERE</div>
          <h1>Connect your <span className="gradient-ink">Instagram</span> to get started.</h1>
          <p className="hero-description">Bring your account into InstaFlow to manage content and conversations in one place. You can also explore the sample workspace first.</p>

          <div className="connect-choice-card">
            <div className="connect-choice-heading">
              <span className="connect-instagram-icon"><Camera size={19} /></span>
              <span><strong>Instagram account</strong><small>Connect securely through Meta</small></span>
              <span className="connect-status"><i /> Not connected</span>
            </div>
            <button type="button" className="button-primary connect-action" onClick={() => setShowSetupNotice(true)}>
              Connect Instagram <ArrowRight size={16} />
            </button>
            {showSetupNotice && (
              <p className="connect-setup-notice" role="status">
                Live Instagram connection isn’t configured in this build yet. No account has been connected; you can continue with the demo workspace below.
              </p>
            )}
            <div className="connect-divider"><span>OR</span></div>
            <button type="button" className="button-secondary connect-demo-action" onClick={() => navigate(destination)}>
              Continue with demo <ArrowRight size={16} />
            </button>
            <p className="connect-demo-note"><ShieldCheck size={14} /> Sample data only. No actions are sent to Instagram.</p>
          </div>
        </section>

        <div className="connect-visual">
          <HeroScene />
          <p><Sparkles size={14} /> A preview of what you can build in InstaFlow</p>
        </div>
      </main>
      <footer className="connect-footer">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark"><Camera size={16} /></span>
          <span>InstaFlow<span className="brand-ai">AI</span></span>
        </Link>
        <span>Explore the demo without connecting an account.</span>
        <Link to="/privacy" className="footer-workspace">Privacy policy</Link>
      </footer>
    </div>
  )
}

export default LandingPage