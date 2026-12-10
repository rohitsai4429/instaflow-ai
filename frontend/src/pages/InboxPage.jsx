import React, { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle, MessageCircle, RotateCcw, Search, Send, UserPlus } from 'lucide-react'
import api from '../services/api'
import { useWorkspace } from '../context/WorkspaceContext'
import { useToast } from '../components/ToastProvider'

export default function InboxPage() {
  const [conversations, setConversations] = useState([])
  const [selected, setSelected] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { accounts } = useWorkspace()
  const notify = useToast()

  useEffect(() => {
    api.get('/conversations').then(response => {
      setConversations(response.data)
      if (response.data[0]) openConversation(response.data[0])
    }).catch(() => setError('Could not load inbox conversations.'))
  }, [])

  async function openConversation(conversation) {
    setSelected(conversation)
    setError('')
    try {
      const response = await api.get(`/conversations/${conversation.id}/messages`)
      setMessages(response.data)
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not load this conversation.')
    }
  }

  const visible = useMemo(() => conversations.filter(conversation => {
    const matchesSearch = `${conversation.customer_name} ${conversation.customer_username} ${conversation.last_message || ''}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (filter === 'all' || conversation.status === filter)
  }), [conversations, filter, search])

  async function saveReply() {
    if (!draft.trim() || !selected || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await api.post(`/conversations/${selected.id}/messages`, { content: draft.trim() })
      setMessages(current => [...current, response.data])
      setConversations(current => current.map(conversation => conversation.id === selected.id ? { ...conversation, last_message: draft.trim() } : conversation))
      setDraft('')
      notify('Reply draft saved locally; it was not sent to Instagram.', 'info')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not save your reply.')
    } finally {
      setBusy(false)
    }
  }

  async function createLead() {
    if (!selected || !accounts[0]) {
      setError('Connect an account before creating a lead.')
      return
    }
    try {
      await api.post('/leads', { account_id: accounts[0].id, username: selected.customer_username, category: 'Inbox enquiry', notes: selected.last_message || '' })
      notify(`@${selected.customer_username} added to Lead CRM.`)
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not create the lead.')
    }
  }

  async function toggleConversationStatus() {
    if (!selected) return
    const status = selected.status === 'closed' ? 'open' : 'closed'
    setError('')
    try {
      const response = await api.patch(`/conversations/${selected.id}`, { status })
      setSelected(response.data)
      setConversations(current => current.map(item => item.id === selected.id ? response.data : item))
      notify(`Conversation marked ${status}.`)
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not update conversation status.')
    }
  }

  return (
    <div>
      <div className="page-heading"><div><p className="eyebrow">CUSTOMER CARE</p><h1>Every conversation matters</h1><p className="heading-subtitle">Stay close to your customers and keep context in one place.</p></div></div>
      {error && <div className="error-message">{error}</div>}
      <section className={`inbox-layout premium-inbox${selected ? ' has-selection' : ''}`}>
        <aside className="conversation-list">
          <div className="conversation-tools"><div className="search-field"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search conversations" /></div><select aria-label="Filter conversations" value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All conversations</option><option value="open">Open</option><option value="closed">Closed</option></select></div>
          {visible.map(conversation => <button className={selected?.id === conversation.id ? 'conversation active' : 'conversation'} onClick={() => openConversation(conversation)} key={conversation.id}><div className="avatar">{conversation.customer_name[0]}</div><div><strong>{conversation.customer_name}</strong><small>@{conversation.customer_username}</small><p>{conversation.last_message || 'No messages yet'}</p></div>{conversation.unread && <span className="unread-dot" />}</button>)}
          {!visible.length && <div className="inbox-empty"><MessageCircle size={20} /><strong>No conversations found</strong><span>Try a different search or filter.</span></div>}
        </aside>
        <div className="chat-panel">
          {selected ? <>
            <div className="chat-header"><button className="mobile-back" onClick={() => setSelected(null)} aria-label="Back to conversations"><ArrowLeft size={17} /></button><div className="avatar">{selected.customer_name[0]}</div><div className="chat-customer-title"><strong>{selected.customer_name}</strong><small>@{selected.customer_username} · {selected.status}</small></div><span className="local-only-badge">DEMO INBOX</span><button className="secondary-button create-lead-button" onClick={toggleConversationStatus}>{selected.status === 'closed' ? <RotateCcw size={14} /> : <CheckCircle size={14} />} {selected.status === 'closed' ? 'Reopen' : 'Close'}</button><button className="secondary-button create-lead-button" onClick={createLead}><UserPlus size={14} /> Create lead</button></div>
            <div className="chat-messages">
              {messages.map(message => <div key={message.id} className={`bubble ${message.direction}`}>{message.content}</div>)}
              {!messages.length && <div className="thread-empty"><div className="thread-avatar">{selected.customer_name[0]}</div><strong>Start a thoughtful conversation</strong><span>Customer’s latest message</span><div className="bubble incoming">{selected.last_message || 'No messages in this thread yet.'}</div></div>}
            </div>
            <div className="chat-footer">
              <div className="quick-replies">{['Thanks for reaching out!', 'I’d be happy to help.', 'Could you share a little more?'].map(reply => <button key={reply} onClick={() => setDraft(reply)}>{reply}</button>)}</div>
              <div className="chat-compose"><input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a reply draft…" onKeyDown={event => event.key === 'Enter' && saveReply()} /><button className="primary-button" disabled={busy || !draft.trim()} onClick={saveReply}><Send size={16} /> {busy ? 'Saving' : 'Save draft'}</button></div>
              <small className="delivery-disclaimer">Demo mode · Replies are stored here only and are not sent to Instagram.</small>
            </div>
          </> : <div className="empty-state"><div><MessageCircle size={25} /><strong>Select a conversation</strong><span>Choose a customer to review their thread.</span></div></div>}
        </div>
      </section>
    </div>
  )
}
