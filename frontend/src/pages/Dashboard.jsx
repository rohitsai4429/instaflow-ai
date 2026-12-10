import React, { useEffect, useState } from 'react'
import {
  ArrowUpRight, Camera, Heart, MessageCircle, MousePointerClick, Send,
  Sparkles, Users, WandSparkles
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { useWorkspace } from '../context/WorkspaceContext'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [posts, setPosts] = useState([])
  const [days, setDays] = useState('30')
  const [chartMetric, setChartMetric] = useState('engagement')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const { accountId } = useWorkspace()

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = { days: Number(days) }
    if (accountId) params.account_id = accountId
    Promise.all([api.get('/dashboard', { params }), api.get('/posts')])
      .then(([dashboard, postResponse]) => {
        if (!active) return
        setData(dashboard.data)
        setPosts(postResponse.data.filter(post => !accountId || String(post.account_id) === String(accountId)))
      })
      .catch(() => { if (active) setError('Could not load dashboard data. Check your API connection and try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [accountId, days])

  const metrics = data ? [
    ['Posts', data.posts, Camera],
    ['Likes', data.likes, Heart],
    ['Comments', data.comments, MessageCircle],
    ['Reach', data.reach, MousePointerClick],
    ['Conversations', data.conversations, Send],
    ['Leads', data.leads, Users],
  ] : []
  const upcoming = posts.filter(post => post.status === 'scheduled').slice(0, 3)
  const topPosts = [...(data?.top_posts || [])].sort((a, b) =>
    (b.likes || 0) + (b.comments || 0) - (a.likes || 0) - (a.comments || 0)
  ).slice(0, 3)

  return (
    <div className="dashboard-page">
      <div className="page-heading dashboard-heading">
        <div><p className="eyebrow">YOUR WORKSPACE AT A GLANCE</p><h1>Your social pulse</h1><p className="heading-subtitle">A clear view of the conversations and content moving your business forward.</p></div>
        <label className="range-control"><span>Time period</span><select value={days} onChange={event => setDays(event.target.value)}><option value="7">Last 7 days</option><option value="15">Last 15 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option></select></label>
      </div>
      {error && <div className="error-message">{error}</div>}
      {data?.demo && <div className="demo-banner"><strong>Demo workspace</strong><span>Sample account data. Meta API activity is not connected.</span></div>}
      {loading ? <div className="metric-grid">{Array.from({ length: 6 }, (_, index) => <div className="metric-card skeleton" key={index} />)}</div> : (
        <div className="metric-grid">
          {metrics.map(([label, value, Icon], index) => (
            <article className={`metric-card metric-card-${index}`} key={label}>
              <div className="metric-icon"><Icon size={17} /></div>
              <small>{label}</small>
              <strong>{typeof value === 'number' ? value.toLocaleString() : '—'}</strong>
              <span className="metric-context">{label === 'Reach' ? 'Accounts reached' : `In the last ${days} days`}</span>
            </article>
          ))}
        </div>
      )}
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div><p>Engagement at a glance</p><strong>{data?.engagement_rate || 0}% <small>engagement rate</small></strong></div>
            <span className="chart-context">Post totals · last {days} days</span>
          </div>
          <div className="dashboard-chart-controls" role="group" aria-label="Dashboard chart metric">
            {[['engagement', 'Engagement'], ['reach', 'Reach'], ['posts', 'Post count']].map(([value, label]) => (
              <button type="button" className={chartMetric === value ? 'active' : ''} key={value} onClick={() => setChartMetric(value)}>{label}</button>
            ))}
          </div>
          <div className="chart-wrap">
            {data?.post_performance?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.post_performance}>
                  <defs><linearGradient id="engagement" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#7460d7" stopOpacity={0.25}/><stop offset="95%" stopColor="#7460d7" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ebeaf0" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip formatter={(value, name) => [value, name === 'engagement' ? 'Likes + comments' : name]} labelFormatter={(label, payload) => payload?.[0]?.payload?.caption || label} />
                  <Area type="monotone" dataKey={chartMetric} name={chartMetric === 'posts' ? 'Posts' : chartMetric} stroke="#7460d7" strokeWidth={2.5} fill="url(#engagement)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="chart-empty"><div className="empty-visual"><Camera size={24} /></div><strong>Content performance will show here</strong><span>Save or publish posts to start comparing engagement.</span><Link to="/studio">Create a post <ArrowUpRight size={14} /></Link></div>}
          </div>
        </section>
        <section className="pulse-card">
          <div className="pulse-orbit orbit-one" /><div className="pulse-orbit orbit-two" />
          <div className="pulse-object"><Camera size={31} /></div>
          <span className="pulse-chip pulse-chip-a"><Heart size={13} /> {data?.likes || 0}</span>
          <span className="pulse-chip pulse-chip-b"><MessageCircle size={13} /> {data?.comments || 0}</span>
          <p className="eyebrow">SOCIAL PULSE</p><h2>Small moments.<br />Meaningful growth.</h2>
          <p className="pulse-description">Stay close to your audience and let every interaction inform your next move.</p>
          <Link to="/inbox" className="pulse-link">Open your inbox <ArrowUpRight size={15} /></Link>
        </section>
      </div>
      <div className="dashboard-visual-grid">
        <section className="panel dashboard-detail-chart">
          <div className="panel-heading"><div><p>Top post performance</p><span>Engagement across the strongest posts in this period.</span></div></div>
          <div className="dashboard-secondary-chart">
            {topPosts.length ? <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topPosts.map(post => ({ ...post, engagement: (post.likes || 0) + (post.comments || 0) }))} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ebeaf0" />
                <XAxis type="number" axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="caption" axisLine={false} tickLine={false} width={110} tickFormatter={value => `${value.slice(0, 18)}${value.length > 18 ? '…' : ''}`} />
                <Tooltip />
                <Bar dataKey="engagement" name="Likes + comments" fill="#7460d7" radius={[0, 7, 7, 0]} />
              </BarChart>
            </ResponsiveContainer> : <div className="compact-empty">No post activity in this period.</div>}
          </div>
        </section>
        <section className="panel dashboard-detail-chart">
          <div className="panel-heading"><div><p>Engagement mix</p><span>Likes and comments · last {days} days.</span></div></div>
          <div className="dashboard-secondary-chart">
            {data && (data.likes + data.comments) > 0 ? <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={[{ name: 'Likes', value: data.likes }, { name: 'Comments', value: data.comments }]} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={4}>
                  <Cell fill="#7460d7" /><Cell fill="#49a88d" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer> : <div className="compact-empty">Engagement breakdown will appear here.</div>}
          </div>
          <div className="dashboard-pie-legend"><span><i className="likes-dot" /> Likes <strong>{(data?.likes || 0).toLocaleString()}</strong></span><span><i className="comments-dot" /> Comments <strong>{(data?.comments || 0).toLocaleString()}</strong></span></div>
        </section>
      </div>
      <div className="dashboard-lower">
        <section className="panel content-panel">
          <div className="panel-heading"><div><p>Content that connects</p><span>Best engagement in this period</span></div><Link to="/studio">View content <ArrowUpRight size={14} /></Link></div>
          {topPosts.length ? topPosts.map(post => <div className="top-post-row" key={post.id}><div className="post-thumb">{post.media_url ? <img src={post.media_url} alt="" /> : <Camera size={17} />}</div><div className="top-post-copy"><strong>{post.caption || 'Untitled post'}</strong><small>{(post.likes || 0).toLocaleString()} likes · {(post.comments || 0).toLocaleString()} comments</small></div><span className="engagement-total">{((post.likes || 0) + (post.comments || 0)).toLocaleString()}<small>engagements</small></span></div>) : <div className="compact-empty">No post performance for this period yet.</div>}
        </section>
        <section className="panel upcoming-panel">
          <div className="panel-heading"><div><p>What’s coming up?</p><span>Your next scheduled posts</span></div><Link to="/calendar">Calendar <ArrowUpRight size={14} /></Link></div>
          {upcoming.length ? upcoming.map(post => <div className="upcoming-row" key={post.id}><div className="upcoming-icon"><Camera size={16} /></div><div><strong>{post.caption || 'Scheduled post'}</strong><small>{post.scheduled_at ? new Date(post.scheduled_at).toLocaleString() : 'Scheduled'}</small></div></div>) : <div className="schedule-empty"><Sparkles size={18} /><span>Your calendar is clear. Plan a post when you’re ready.</span><Link to="/studio">Start creating</Link></div>}
        </section>
      </div>
      <Link to="/assistant" className="assistant-fab"><WandSparkles size={16} /> Ask AI <ArrowUpRight size={13} /></Link>
    </div>
  )
}
