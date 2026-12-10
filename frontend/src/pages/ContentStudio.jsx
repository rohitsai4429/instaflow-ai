import React, { useEffect, useRef, useState } from 'react'
import { Calendar, Camera, Check, Heart, Image, MessageCircle, Plus, Send, Sparkles, WandSparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useWorkspace } from '../context/WorkspaceContext'
import { useToast } from '../components/ToastProvider'

export default function ContentStudio() {
  const [accounts, setAccounts] = useState([])
  const [posts, setPosts] = useState([])
  const [draft, setDraft] = useState({ account_id: '', caption: '', status: 'draft', media_type: 'image', scheduled_at: '' })
  const [ai, setAi] = useState({ topic: '', niche: '', audience: '', tone: 'friendly', language: 'English', generation_type: 'caption' })
  const [result, setResult] = useState('')
  const [captionOptions, setCaptionOptions] = useState([])
  const [tags, setTags] = useState([])
  const [suggestedTags, setSuggestedTags] = useState([])
  const [tagInput, setTagInput] = useState('')
  const [mediaPreview, setMediaPreview] = useState('')
  const [mediaUrl, setMediaUrl] = useState('')
  const [bufferConnected, setBufferConnected] = useState(false)
  const [bufferChannels, setBufferChannels] = useState([])
  const [bufferChannelId, setBufferChannelId] = useState('')
  const [bufferError, setBufferError] = useState('')
  const [bufferBusy, setBufferBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileInput = useRef(null)
  const { accountId } = useWorkspace()
  const notify = useToast()
  const navigate = useNavigate()
  const minScheduleDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)

  useEffect(() => {
    api.get('/accounts').then(r => {
      setAccounts(r.data)
      const selected = r.data.find(account => String(account.id) === String(accountId)) || r.data[0]
      if (selected) setDraft(d => ({ ...d, account_id: selected.id }))
    }).catch(() => setError('Could not load connected accounts.'))
    api.get('/posts').then(r => setPosts(r.data)).catch(() => setError('Could not load saved posts.'))
  }, [accountId])

  useEffect(() => {
    let active = true
    async function loadBufferChannels() {
      try {
        const status = await api.get('/integrations/buffer/status')
        if (!active || !status.data.connected) return
        setBufferConnected(true)
        const organizations = await api.get('/integrations/buffer/organizations')
        if (!active || !organizations.data.length) return
        const savedOrganizationId = window.localStorage.getItem('instaflow_buffer_organization_id')
        const organization = organizations.data.find(item => item.id === savedOrganizationId) || organizations.data[0]
        const channels = await api.get('/integrations/buffer/channels', {
          params: { organization_id: organization.id }
        })
        if (!active) return
        setBufferConnected(true)
        setBufferChannels(channels.data)
        const savedChannelId = window.localStorage.getItem('instaflow_buffer_channel_id') || ''
        if (channels.data.some(channel => channel.id === savedChannelId)) setBufferChannelId(savedChannelId)
      } catch (requestError) {
        if (active) setBufferError(requestError.response?.data?.detail || 'Could not load Buffer channels.')
      }
    }
    loadBufferChannels()
    return () => { active = false }
  }, [])

  useEffect(() => () => { if (mediaPreview) URL.revokeObjectURL(mediaPreview) }, [mediaPreview])

  function addTag(value) {
    const tag = value.trim().replace(/^#/, '').replace(/\s+/g, '')
    if (!tag) {
      setTagInput('')
      return
    }
    const normalized = tag.toLowerCase()
    setTags(current => current.some(item => item.toLowerCase() === normalized) ? current : [...current, tag])
    setSuggestedTags(current => current.filter(item => item.toLowerCase() !== normalized))
    setTagInput('')
  }

  function useGeneratedCaption() {
    const generatedTags = [...new Set((result.match(/#[\p{L}\p{N}_]+/gu) || []).map(tag => tag.slice(1)))]
    const selected = new Set(tags.map(tag => tag.toLowerCase()))
    setSuggestedTags(current => {
      const unique = new Map([...current, ...generatedTags].map(tag => [tag.toLowerCase(), tag]))
      return [...unique.values()].filter(tag => !selected.has(tag.toLowerCase()))
    })
    setDraft(current => ({
      ...current,
      caption: result
        .replace(/#[\p{L}\p{N}_]+/gu, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/ *\n */g, '\n')
        .trim()
    }))
  }

  async function generate(type, nextOption = false) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await api.post('/ai/generate', {
        ...ai,
        generation_type: type,
        caption: draft.caption,
        previous_options: type === 'caption' && nextOption ? captionOptions.slice(-5) : []
      })
      if (type === 'hashtags') {
        setCaptionOptions([])
        const suggestions = [...new Set((response.data.result.match(/#[\p{L}\p{N}_]+/gu) || []).map(tag => tag.slice(1)))]
        const selected = new Set(tags.map(tag => tag.toLowerCase()))
        setSuggestedTags(current => {
          const unique = new Map([...current, ...suggestions].map(tag => [tag.toLowerCase(), tag]))
          return [...unique.values()].filter(tag => !selected.has(tag.toLowerCase()))
        })
        if (!suggestions.length && !response.data.demo) setError('No hashtag suggestions were returned. Please try again.')
        setNotice(response.data.notice || (response.data.demo
          ? 'Local demo suggestion. Configure an AI provider for live hashtag generation.'
          : response.data.fallback
            ? `Primary provider unavailable; hashtags came from ${response.data.provider}.`
            : `Hashtags generated with ${response.data.provider}.`))
      } else {
        setResult(response.data.result)
        setCaptionOptions(current => nextOption ? [...current, response.data.result] : [response.data.result])
        setNotice(response.data.notice || (response.data.demo
          ? 'Local demo response. Configure an AI provider for live content.'
          : response.data.fallback
            ? `Primary provider unavailable; content came from ${response.data.provider}.`
            : `Generated with ${response.data.provider}.`))
      }
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Content generation failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function save(status) {
    if (!draft.account_id) {
      setError('Choose an Instagram account before saving.')
      return
    }
    if (status === 'scheduled' && !draft.scheduled_at) {
      setError('Choose a date and time to schedule this draft.')
      return
    }
    if (status === 'scheduled' && new Date(draft.scheduled_at).getTime() <= Date.now()) {
      setError('Choose a future date and time for this post.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const caption = [draft.caption.trim(), tags.length ? tags.map(tag => `#${tag}`).join(' ') : ''].filter(Boolean).join('\n\n')
      const response = await api.post('/posts', {
        account_id: Number(draft.account_id),
        caption,
        status,
        media_type: draft.media_type,
        media_url: mediaUrl.startsWith('https://') ? mediaUrl : null,
        scheduled_at: status === 'scheduled' ? new Date(draft.scheduled_at).toISOString() : null
      })
      if (status === 'scheduled') {
        notify('Your post is scheduled and added to the calendar. It will not publish to Instagram automatically.')
        navigate('/calendar', { state: { scheduledAt: response.data.scheduled_at } })
        return
      }
      const postsResponse = await api.get('/posts')
      setPosts(postsResponse.data)
      setDraft(current => ({ ...current, caption: '', status: 'draft', scheduled_at: '' }))
      setTags([])
      setSuggestedTags([])
      setResult('')
      setCaptionOptions([])
      notify('Draft saved to your workspace.')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not save your post. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function scheduleWithBuffer() {
    if (!bufferChannelId) {
      setBufferError('Choose a Buffer channel in Settings before scheduling.')
      return
    }
    if (!draft.scheduled_at) {
      setBufferError('Choose a date and time before scheduling.')
      return
    }
    if (!draft.caption.trim() && !tags.length) {
      setBufferError('Add caption text or hashtags before scheduling.')
      return
    }
    if (!mediaUrl.startsWith('https://')) {
      setBufferError('Enter a publicly accessible HTTPS media URL for Buffer.')
      return
    }
    setBufferBusy(true)
    setBufferError('')
    try {
      const text = [draft.caption.trim(), tags.length ? tags.map(tag => `#${tag}`).join(' ') : '']
        .filter(Boolean)
        .join('\n\n')
      const response = await api.post('/integrations/buffer/posts', {
        channel_id: bufferChannelId,
        text,
        due_at: new Date(draft.scheduled_at).toISOString(),
        media_url: mediaUrl,
        media_type: draft.media_type
      })
      notify(`Scheduled with Buffer${response.data.due_at ? ` for ${new Date(response.data.due_at).toLocaleString()}` : ''}.`)
    } catch (requestError) {
      setBufferError(requestError.response?.data?.detail || 'Could not schedule this post with Buffer.')
    } finally {
      setBufferBusy(false)
    }
  }

  function selectMedia(file) {
    if (!file) return
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setError('Choose an image or video file.')
      return
    }
    setError('')
    setDraft(current => ({ ...current, media_type: file.type.startsWith('video/') ? 'video' : 'image' }))
    setMediaPreview(URL.createObjectURL(file))
  }

  return (
    <div className="studio-page">
      <div className="page-heading"><div><p className="eyebrow">YOUR CREATIVE WORKSPACE</p><h1>Create something worth sharing</h1><p className="heading-subtitle">Shape the story, find your words, and plan when it goes live.</p></div></div>
      {error && <div className="error-message">{error}</div>}
      <div className="studio-grid">
        <section className="panel studio-editor">
          <div className="panel-heading"><div><p>Post editor</p><span>Build your next post</span></div><span className="status-pill">{draft.status}</span></div>
          <button type="button" className={`upload-box${mediaPreview ? ' has-preview' : ''}`} onClick={() => fileInput.current?.click()} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); selectMedia(event.dataTransfer.files[0]) }}>
            {mediaPreview ? draft.media_type === 'video' ? <video src={mediaPreview} controls /> : <img src={mediaPreview} alt="Selected post preview" /> : <><span className="upload-illustration"><Image size={24} /></span><strong>Drop your media here</strong><small>or browse to choose an image or video · local preview</small></>}
          </button>
          <input ref={fileInput} className="visually-hidden" type="file" accept="image/*,video/*" onChange={event => selectMedia(event.target.files?.[0])} />
          <label>Instagram account<select value={draft.account_id} onChange={e => setDraft({ ...draft, account_id: e.target.value })}>{accounts.map(a => <option value={a.id} key={a.id}>@{a.username}</option>)}</select></label>
          <label>Caption<textarea rows={5} value={draft.caption} onChange={e => setDraft({ ...draft, caption: e.target.value })} placeholder="What would you like your audience to remember?" /></label>
          <div className="tag-editor"><div className="tag-heading"><strong>Hashtags</strong><button className="text-button" type="button" disabled={busy} onClick={() => generate('hashtags')}><Sparkles size={13} /> Suggest with AI</button></div><div className="tag-input-row"><input value={tagInput} onChange={event => setTagInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addTag(tagInput) } }} placeholder="Add a hashtag and press Enter" /><button className="icon-button" type="button" onClick={() => addTag(tagInput)} aria-label="Add hashtag"><Plus size={16} /></button></div><div className="tag-section-label">Added to post</div>{tags.length ? <div className="tag-chips">{tags.map(tag => <span className="tag-chip" key={tag}>#{tag}<button className="tag-chip-remove" type="button" onClick={() => setTags(current => current.filter(item => item !== tag))} aria-label={`Remove #${tag}`}>×</button></span>)}</div> : <span className="tag-empty">No hashtags added.</span>}{suggestedTags.length > 0 && <div className="suggested-hashtags"><div className="tag-section-label">Suggestions · click to add</div><div className="tag-chips">{suggestedTags.map(tag => <button className="tag-suggestion" type="button" key={tag} onClick={() => addTag(tag)}><Plus size={11} />#{tag}</button>)}</div></div>}</div>
          <label className="schedule-label"><span><Calendar size={14} /> Schedule date and time</span><input type="datetime-local" min={minScheduleDate} value={draft.scheduled_at} onChange={e => setDraft({ ...draft, scheduled_at: e.target.value })} /></label>
          <section className="buffer-publish-box">
            <div className="buffer-publish-heading"><strong>Publish through Buffer</strong><span>Buffer will manage scheduling for the connected social channel.</span></div>
            {bufferError && <div className="error-message" role="alert">{bufferError}</div>}
            {bufferConnected && bufferChannels.length > 0 ? (
              <>
                <label>Buffer channel
                  <select value={bufferChannelId} onChange={event => {
                    setBufferChannelId(event.target.value)
                    window.localStorage.setItem('instaflow_buffer_channel_id', event.target.value)
                  }}>
                    <option value="">Choose a channel</option>
                    {bufferChannels.map(channel => <option value={channel.id} key={channel.id}>{channel.name} · {channel.service}</option>)}
                  </select>
                </label>
                <label>Public media URL
                  <input type="url" value={mediaUrl} onChange={event => setMediaUrl(event.target.value)} placeholder="https://example.com/image.jpg" />
                  <small>Buffer must be able to fetch this HTTPS URL. Local file previews are not uploaded.</small>
                </label>
                <button type="button" className="primary-button" disabled={bufferBusy} onClick={scheduleWithBuffer}>
                  {bufferBusy ? 'Scheduling…' : 'Schedule with Buffer'}
                </button>
              </>
            ) : bufferConnected ? (
              <p className="buffer-empty-note">No Buffer channels are available. Review your organization in Settings.</p>
            ) : (
              <div className="buffer-empty-note">
                Connect Buffer and choose a channel in Settings to publish from this editor.
                <button type="button" className="text-button" onClick={() => navigate('/workspace/settings')}>Open Settings</button>
              </div>
            )}
          </section>
          {notice && <div className="success-message"><Check size={14} /> {notice}</div>}
          <div className="form-actions"><button className="secondary-button" disabled={busy} onClick={() => save('draft')}>Save draft</button><button className="primary-button" disabled={busy} onClick={() => save('scheduled')}>{busy ? 'Saving…' : 'Schedule post'}</button></div>
        </section>
        <div className="studio-side">
          <aside className="panel ai-panel">
            <div className="panel-heading"><div><p><Sparkles size={16} /> Need a better caption?</p><span>Let’s create something brilliant.</span></div></div>
            <label>Topic<input value={ai.topic} onChange={e => setAi({ ...ai, topic: e.target.value })} placeholder="A new collection launch" /></label>
            <label>Business niche<input value={ai.niche} onChange={e => setAi({ ...ai, niche: e.target.value })} placeholder="Independent fashion" /></label>
            <label>Target audience<input value={ai.audience} onChange={e => setAi({ ...ai, audience: e.target.value })} placeholder="Style-conscious shoppers" /></label>
            <div className="split-fields"><label>Tone<select value={ai.tone} onChange={e => setAi({ ...ai, tone: e.target.value })}><option>friendly</option><option>premium</option><option>playful</option><option>informative</option></select></label><label>Language<select value={ai.language} onChange={e => setAi({ ...ai, language: e.target.value })}><option>English</option><option>Hindi</option><option>Spanish</option></select></label></div>
            <button className="primary-button full" disabled={busy} onClick={() => generate('caption')}><WandSparkles size={16} /> {busy ? 'Working…' : 'Generate caption'}</button>
            {result && <div className="ai-result"><textarea value={result} onChange={e => setResult(e.target.value)} />{captionOptions.length > 0 && <div className="ai-result-actions"><span>Option {captionOptions.length}</span><button className="text-button" type="button" disabled={busy} onClick={() => generate('caption', true)}>Generate next option</button></div>}<button className="text-button" type="button" onClick={useGeneratedCaption}>Use this caption</button></div>}
            {notice && <div className="integration-note">{notice}</div>}
          </aside>
          <section className="post-preview">
            <div className="preview-label"><Camera size={14} /> LIVE PREVIEW</div>
            <div className="instagram-preview">
              <div className="ig-preview-head"><div className="avatar">{accounts.find(account => String(account.id) === String(draft.account_id))?.username?.[0]?.toUpperCase() || 'I'}</div><strong>@{accounts.find(account => String(account.id) === String(draft.account_id))?.username || 'your_account'}</strong></div>
              <div className="ig-preview-media">{mediaPreview ? draft.media_type === 'video' ? <video src={mediaPreview} muted /> : <img src={mediaPreview} alt="Post preview" /> : <div className="media-placeholder"><Camera size={28} /><span>Your media preview</span></div>}</div>
              <div className="ig-preview-body"><div className="ig-preview-reactions"><Heart size={17} /><MessageCircle size={17} /><Send size={17} /></div><p><strong>@{accounts.find(account => String(account.id) === String(draft.account_id))?.username || 'your_account'}</strong> {draft.caption || 'Your caption will appear here as you write.'}</p>{tags.length > 0 && <span className="preview-hashtags">{tags.map(tag => `#${tag}`).join(' ')}</span>}</div>
            </div>
          </section>
        </div>
      </div>
      <section className="panel post-list-panel"><div className="panel-heading"><div><p>Recent posts</p><span>Saved content for your workspace</span></div></div>{posts.length ? posts.slice(0, 5).map(post => <div className="post-row" key={post.id}><div className="post-thumb"><Camera size={17} /></div><div><strong>{post.caption || 'Untitled draft'}</strong><small>{post.status}</small></div><span>{post.likes || 0} likes</span></div>) : <div className="compact-empty">No posts yet. Save a draft to start building your library.</div>}</section>
    </div>
  )
}
