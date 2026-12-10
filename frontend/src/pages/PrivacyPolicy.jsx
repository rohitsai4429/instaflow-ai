import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Camera, Moon, Sun } from 'lucide-react'
import './PrivacyPolicy.css'

function readLandingTheme() {
  try {
    return window.localStorage.getItem('instaflow-theme') || 'dark'
  } catch {
    return 'dark'
  }
}

export default function PrivacyPolicy() {
  const [theme, setTheme] = useState(readLandingTheme)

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
    <div className="landing-page privacy-page" data-theme={theme}>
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
          <Link to="/" className="header-signin"><ArrowLeft size={15} /> Back to home</Link>
        </div>
      </header>

      <main className="privacy-content">
        <p className="privacy-eyebrow">INSTAFLOW AI · PRIVACY</p>
        <h1>Privacy Policy</h1>
        <p className="privacy-updated">Last updated: December 10, 2026</p>
        <p className="privacy-intro">
          This policy describes what information the InstaFlow AI application may process and how it is handled.
          The current application is a demo: live Instagram and Buffer connections are not enabled.
        </p>

        <section>
          <h2>Information we collect</h2>
          <p>Depending on how you use the application, information stored in its workspace may include:</p>
          <ul>
            <li>Information submitted to account or authentication endpoints, such as your name, email address, and password (stored as a password hash, not plain text).</li>
            <li>Workspace content you create or enter, such as captions, scheduled-post details, automation rules, lead notes, and AI prompts or generated drafts.</li>
            <li>Instagram-related information you enter, such as usernames, profile image URLs, comments, messages, and account metrics. The demo may also display sample data that is not collected from Instagram.</li>
            <li>Basic preferences saved in your browser, including your selected theme, sidebar state, and selected workspace account.</li>
          </ul>
        </section>

        <section>
          <h2>Instagram and Buffer account information</h2>
          <p>
            InstaFlow currently does not implement Instagram/Meta OAuth, does not connect to Buffer, and does not
            fetch or send account data to either service. The connect screen is informational; its connection
            button does not authorize an account. Demo comments, messages, metrics, and workflow actions are
            examples or local workspace records, not live Instagram activity.
          </p>
          <p>
            If you enter Instagram-related details into workspace fields, those details are handled as workspace
            content and may be saved to the application database. Do not enter passwords, access tokens, or other
            sensitive credentials. If Instagram or Buffer integrations are added in a future version, this policy
            should be updated to explain the data accessed and how it is used.
          </p>
        </section>

        <section>
          <h2>How we use information</h2>
          <p>
            Information is used to provide the workspace features you request, save and display your workspace
            records, respond to support or deletion requests, and generate AI-assisted drafts when an AI provider
            is configured. The demo does not publish posts, send replies, or message Instagram users.
          </p>
        </section>

        <section>
          <h2>Storage and security</h2>
          <p>
            Workspace records are stored in the database configured by the application operator (SQLite by
            default in local development, or PostgreSQL if configured). Browser preferences are stored in your
            browser's local storage. Passwords handled by the backend are hashed before storage. The current demo
            does not connect Instagram or Buffer and therefore does not receive their access tokens.
          </p>
          <p>
            Security depends on how the application and its database are deployed and maintained. No online
            service can guarantee absolute security; do not submit information you are not authorized to share.
          </p>
        </section>

        <section>
          <h2>When information is shared</h2>
          <p>
            We do not sell personal information. If the operator configures an AI provider, the prompt and
            context needed for a generation request may be sent to Gemini, Groq, OpenRouter, Mistral, or Together AI.
            When a provider fails, the application may try another configured provider, so the same request may
            be sent to more than one provider. Review the selected provider's privacy terms before submitting
            personal or confidential information. The application operator does not control providers' handling
            of data after they receive it.
          </p>
          <p>
            The database or hosting provider used for a particular deployment may also process information to
            operate that deployment. No Instagram or Buffer data is shared with those services through an
            integration in the current demo.
          </p>
        </section>

        <section>
          <h2>Data deletion requests</h2>
          <p>
            To request deletion of information associated with you, email us from the address below. Include
            enough detail for us to identify the relevant account or workspace, but do not email passwords or
            access tokens. We may ask for reasonable verification before acting. We will review the request and
            confirm what can be deleted from the application database; deletion from third-party AI or hosting
            providers may also be subject to their own processes and retention terms.
          </p>
          <p>
            You can clear browser preferences by clearing this site's local storage in your browser. This does
            not delete records held in the application database.
          </p>
        </section>

        <section>
          <h2>Contact</h2>
          <p>
            For privacy questions or data-deletion requests, contact{' '}
            <a href="mailto:rohitsaikamepalli@gmail.com">rohitsaikamepalli@gmail.com</a>.
          </p>
        </section>
      </main>

      <footer className="landing-footer privacy-footer">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-mark"><Camera size={17} /></span>
          <span>InstaFlow<span className="brand-ai">AI</span></span>
        </Link>
        <span>Make every conversation count.</span>
        <Link to="/" className="footer-workspace">Back to home</Link>
      </footer>
    </div>
  )
}
