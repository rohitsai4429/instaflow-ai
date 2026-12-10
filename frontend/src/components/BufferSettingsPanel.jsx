import React, { useEffect, useState } from 'react'
import { ExternalLink, PlugZap, ShieldCheck, Unplug } from 'lucide-react'
import api from '../services/api'

export default function BufferSettingsPanel() {
  const [status, setStatus] = useState({ connected: false })
  const [organizations, setOrganizations] = useState([])
  const [channels, setChannels] = useState([])
  const [organizationId, setOrganizationId] = useState('')
  const [publishingChannelId, setPublishingChannelId] = useState(
    () => window.localStorage.getItem('instaflow_buffer_channel_id') || ''
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadOrganizations() {
    const response = await api.get('/integrations/buffer/organizations')
    const results = response.data
    setOrganizations(results)
    if (results.length) {
      const saved = window.localStorage.getItem('instaflow_buffer_organization_id')
      const selected = results.find(item => item.id === saved) || results[0]
      setOrganizationId(selected.id)
    }
  }

  async function loadChannels(id) {
    if (!id) {
      setChannels([])
      return
    }
    const response = await api.get('/integrations/buffer/channels', { params: { organization_id: id } })
    setChannels(response.data)
  }

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const response = await api.get('/integrations/buffer/status')
        if (!active) return
        setStatus(response.data)
        if (response.data.connected) await loadOrganizations()
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.detail || 'Could not load Buffer connection status.')
      }
    }
    load()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!organizationId) return
    window.localStorage.setItem('instaflow_buffer_organization_id', organizationId)
    loadChannels(organizationId).catch(requestError => {
      setError(requestError.response?.data?.detail || 'Could not load Buffer channels.')
    })
  }, [organizationId])

  useEffect(() => {
    if (!channels.length) return
    if (publishingChannelId && channels.some(channel => channel.id === publishingChannelId)) {
      window.localStorage.setItem('instaflow_buffer_channel_id', publishingChannelId)
      return
    }
    if (publishingChannelId) {
      setPublishingChannelId('')
      window.localStorage.removeItem('instaflow_buffer_channel_id')
    }
  }, [channels, publishingChannelId])

  async function connect() {
    setBusy(true)
    setError('')
    try {
      const response = await api.post('/integrations/buffer/oauth/start')
      window.location.assign(response.data.authorization_url)
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not start Buffer authorization.')
      setBusy(false)
    }
  }

  async function disconnect() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.delete('/integrations/buffer/connection')
      setStatus({ connected: false })
      setOrganizations([])
      setChannels([])
      setOrganizationId('')
      setNotice('Buffer credentials removed from this workspace. Revoke the app in Buffer settings as well.')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not disconnect Buffer.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel buffer-settings-panel">
      <div className="panel-heading">
        <div>
          <p><PlugZap size={16} /> Buffer connection</p>
          <span>Authorize Buffer to list channels and schedule posts.</span>
        </div>
        {status.connected && <span className="status-pill">Connected</span>}
      </div>
      {error && <div className="error-message" role="alert">{error}</div>}
      {notice && <div className="success-message" role="status">{notice}</div>}
      {status.disabled ? (
        <p>Buffer connection and publishing are paused while login is disabled.</p>
      ) : !status.connected ? (
        <div className="buffer-connect-copy">
          <p>Continue to Buffer to review and approve the requested permissions.</p>
          <button type="button" className="primary-button" onClick={connect} disabled={busy}>
            <ShieldCheck size={15} /> {busy ? 'Opening Buffer…' : 'Connect Buffer'}
          </button>
        </div>
      ) : (
        <>
          <div className="buffer-account-row">
            <div><strong>{status.account_email || 'Buffer account'}</strong><small>Connected using OAuth</small></div>
            <button type="button" className="secondary-button" onClick={disconnect} disabled={busy}>
              <Unplug size={15} /> Disconnect
            </button>
          </div>
          {organizations.length > 0 && (
            <label className="buffer-organization-field">
              Organization
              <select value={organizationId} onChange={event => setOrganizationId(event.target.value)}>
                {organizations.map(organization => (
                  <option value={organization.id} key={organization.id}>{organization.name}</option>
                ))}
              </select>
            </label>
          )}
          {channels.length > 0 ? (
            <div className="buffer-channel-list">
              <label className="buffer-organization-field">
                Default publishing channel
                <select value={publishingChannelId} onChange={event => setPublishingChannelId(event.target.value)}>
                  <option value="">Choose a channel</option>
                  {channels.map(channel => (
                    <option value={channel.id} key={channel.id}>{channel.name} · {channel.service}</option>
                  ))}
                </select>
              </label>
              <strong>Available channels</strong>
              {channels.map(channel => (
                <div className="buffer-channel-row" key={channel.id}>
                  <span>{channel.name}</span><small>{channel.service}</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="compact-empty">No channels were returned for this Buffer organization.</div>
          )}
        </>
      )}
      <p className="buffer-disclaimer">
        Buffer authorization does not itself enable comment or DM sync. Engagement features require supported Buffer API permissions and are not enabled here.
      </p>
      <a href="https://publish.buffer.com/settings/api" className="buffer-api-link" target="_blank" rel="noreferrer">
        Manage Buffer app access <ExternalLink size={13} />
      </a>
    </section>
  )
}
