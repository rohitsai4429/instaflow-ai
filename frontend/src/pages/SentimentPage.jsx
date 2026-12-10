import React, { useEffect, useMemo, useState } from 'react'
import { MessageCircle, Sparkles } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import api from '../services/api'

const sentiments = ['positive', 'neutral', 'negative']
const sentimentColors = { positive: '#42a581', neutral: '#d3a34d', negative: '#d86f78' }

export default function SentimentPage() {
  const [posts, setPosts] = useState([])
  const [comments, setComments] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([api.get('/posts'), api.get('/comments')])
      .then(([postResponse, commentResponse]) => {
        if (!active) return
        setPosts(postResponse.data)
        setComments(commentResponse.data)
      })
      .catch(() => {
        if (active) setError('Could not load sample posts and comments.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const postsWithComments = useMemo(() => posts
    .map(post => ({
      ...post,
      sampleComments: comments.filter(comment => String(comment.post_id) === String(post.id))
    }))
    .filter(post => post.sampleComments.length), [comments, posts])
  const selectedPost = postsWithComments.find(post => String(post.id) === String(selectedId)) || postsWithComments[0]
  const selectedComments = selectedPost?.sampleComments || []
  const counts = selectedComments.reduce((result, comment) => {
    if (sentiments.includes(comment.sentiment)) result[comment.sentiment] += 1
    return result
  }, { positive: 0, neutral: 0, negative: 0 })

  return (
    <div className="sentiment-workspace">
      <div className="page-heading">
        <div>
          <p className="eyebrow">CUSTOMER VOICE</p>
          <h1>Sentiment analysis</h1>
          <p className="heading-subtitle">Choose a demo post to inspect its comments and their sentiment.</p>
        </div>
      </div>
      {error && <div className="error-message">{error}</div>}
      <div className="demo-banner"><strong>Sample data</strong><span>These comments are examples, not live Instagram comments.</span></div>
      {loading ? <div className="panel compact-empty">Loading posts and comments…</div> : postsWithComments.length ? <>
        <section className="sentiment-post-picker" aria-label="Posts with comments">
          {postsWithComments.map(post => (
            <button
              className={`sentiment-post-option${String(post.id) === String(selectedPost?.id) ? ' selected' : ''}`}
              type="button"
              key={post.id}
              onClick={() => setSelectedId(post.id)}
              aria-pressed={String(post.id) === String(selectedPost?.id)}
            >
              <span>{post.status} post · {post.sampleComments.length} comments</span>
              {post.media_url && <img src={post.media_url} alt="" />}
              <strong>{post.caption || 'Untitled post'}</strong>
              <small>View comments and sentiment →</small>
            </button>
          ))}
        </section>
        {selectedPost && <>
          <section className="panel sentiment-detail-panel">
            <div className="panel-heading">
              <div><p><MessageCircle size={17} /> Comment breakdown</p><span>{selectedPost.caption}</span></div>
              <span className="sample-pill"><Sparkles size={13} /> Demo analysis</span>
            </div>
            <div className="sentiment-cards">
              {sentiments.map(sentiment => (
                <article className={`sentiment-summary-card ${sentiment}`} key={sentiment}>
                  <strong>{counts[sentiment]}</strong>
                  <span>{sentiment[0].toUpperCase() + sentiment.slice(1)} · {selectedComments.length ? Math.round(counts[sentiment] / selectedComments.length * 100) : 0}%</span>
                </article>
              ))}
            </div>
            <div className="sentiment-chart-wrap">
              <div><strong>Comment sentiment</strong><span>Distribution for this post</span></div>
              {selectedComments.length ? <ResponsiveContainer width="100%" height={170}>
                <PieChart>
                  <Pie data={sentiments.map(sentiment => ({ name: sentiment, value: counts[sentiment] }))} dataKey="value" nameKey="name" innerRadius={45} outerRadius={67} paddingAngle={4}>
                    {sentiments.map(sentiment => <Cell key={sentiment} fill={sentimentColors[sentiment]} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, `${name[0].toUpperCase()}${name.slice(1)}`]} />
                </PieChart>
              </ResponsiveContainer> : <div className="compact-empty">No comments for this post.</div>}
            </div>
            <div className="sentiment-comment-list">
              {selectedComments.map(comment => (
                <article className="sentiment-comment-row" key={comment.id}>
                  <div>
                    <strong>{comment.author_name} <small>@{comment.author_username}</small></strong>
                    <p>{comment.text}</p>
                  </div>
                  <span className={`sentiment-badge ${comment.sentiment}`}>{comment.sentiment}</span>
                </article>
              ))}
            </div>
          </section>
        </>}
      </> : <div className="panel compact-empty">No demo comments found. Restart the backend so it can seed the sample workspace.</div>}
    </div>
  )
}
