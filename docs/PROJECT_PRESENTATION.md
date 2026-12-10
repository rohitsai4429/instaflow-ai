# InstaFlow AI — Project Presentation Guide

## What the project does

InstaFlow AI is a social media workspace prototype for planning Instagram content and organizing customer conversations. The demo combines a React/Vite frontend with a FastAPI API and SQLAlchemy database. The sample account is deliberately labeled as demo data; the current build does not connect to Meta or send Instagram comments or DMs.

## Feature walkthrough

- **Landing page and workspace:** premium responsive interface with shared dark/light theme, account selector, navigation, and sample workspace entry.
- **Dashboard:** period filters (7, 15, 30, 90 days, and 12 months), post and audience metrics, engagement trend, top-post comparison, engagement mix, and upcoming scheduled content.
- **Content Studio:** edit captions, create AI caption variations and hashtags, preview media, save drafts, and schedule posts to the in-app calendar. Local file previews are not uploaded to Instagram.
- **Calendar:** month navigation and daily views for saved drafts, scheduled posts, and published examples.
- **Customer Inbox:** sample open and closed conversations, search/filter, message history, local reply drafts, and lead creation.
- **Lead CRM:** sample customer pipeline, lead creation, stage changes, notes, and follow-up reminders.
- **Comment Sentiment:** select a sample post to view its comments, sentiment distribution, and positive/neutral/negative breakdown.
- **Automation:** sentiment triage creates a positive reply draft, a neutral draft, or a negative manager-review item. Marking items handled only changes the demo record.
- **AI Assistant and Post Quality:** provider-backed generation with local fallback suggestions. Quality supports saved posts and a new caption draft with an optional local media preview; analysis evaluates caption/hashtag text, supplied context, and saved-post audience comments. Media pixels are not uploaded or visually analyzed.
- **Reports and Settings:** interactive report charts, CSV export, integration status, and Buffer configuration. Buffer scheduling requires a connected account and publicly reachable HTTPS media URL.

## Suggested presentation split

### Rohith — Product overview and platform

- Introduce the customer problem and the InstaFlow AI approach.
- Explain the application architecture, deployment split, demo/live integration boundary, and shared theme.
- Lead the dashboard and Content Studio walkthrough: time filters, charts, captions, hashtags, and scheduling.
- Close with current limitations, deployment requirements, and future work.

### Balaji — Customer Inbox and Lead CRM

- Demonstrate searching and filtering open/closed customer conversations.
- Show the message history, saving a reply draft, and marking a conversation open or closed.
- Create a lead from an inbox conversation and walk through pipeline stages, notes, and follow-up dates.

### Pragn — Comment Sentiment and Automation

- Select posts and review their sample comments and sentiment charts.
- Explain the positive, neutral, and negative paths.
- Run demo triage, review reply drafts, and show how negative comments are routed for management review.
- Emphasize that the workflow does not send anything to Instagram.

### Ruchitha — AI Assistant, Quality, Reports, and Settings

- Ask the assistant for a business recommendation and explain provider-backed versus local demo responses.
- Review a post’s caption/hashtag quality feedback and explain its text-only boundary.
- Show the report filters and download a CSV.
- Summarize API, AI-provider, and Buffer configuration in Settings.

## Suggested live-demo sequence

1. Open the landing page and choose **Open workspace**; the demo should land on the Dashboard.
2. Change the dashboard period and show the visualizations updating.
3. Generate/edit a caption and hashtags, then schedule a post and confirm it in Calendar.
4. Review a customer conversation, create a lead, and update its pipeline stage.
5. Inspect a post’s comments, run sentiment triage, and view the management queue.
6. Ask the assistant for a recommendation and export a report.

## Presenter notes

- Set `VITE_API_URL` in Vercel to the deployed backend API URL ending in `/api`; frontend build variables are fixed at build time.
- Configure backend CORS to include the exact Vercel origin.
- Add an AI provider key on the backend for model-generated content; without one, local demo suggestions are returned.
- Use a persistent database for deployments. Demo mode is shared and is not appropriate for private customer data.
- Live Instagram OAuth, comment/DM delivery, and visual media analysis are not implemented in the current demo.