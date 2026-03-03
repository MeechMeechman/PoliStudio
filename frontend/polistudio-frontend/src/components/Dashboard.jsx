import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCampaignOverview } from '../services/campaignService';
import '../styles/Dashboard.css';

const featureCards = [
  {
    title: 'Voter Universe',
    description: 'Segment, filter, and prioritize persuadable voters.',
    icon: '🗳️',
    link: '/voters',
    tag: 'Field'
  },
  {
    title: 'Phone Banking',
    description: 'Launch campaigns, distribute call lists, and track outcomes.',
    icon: '📞',
    link: '/phone-banking',
    tag: 'Outreach'
  },
  {
    title: 'Door Knocking',
    description: 'Draw turfs, assign volunteers, and log conversations.',
    icon: '🚶',
    link: '/door-knocking',
    tag: 'Field'
  },
  {
    title: 'Donor Tracking',
    description: 'Track donors, giving trends, and recurring opportunities.',
    icon: '💵',
    link: '/donor-tracking',
    tag: 'Fundraising'
  },
  {
    title: 'Volunteer Management',
    description: 'Coordinate people and match skills to campaign needs.',
    icon: '🤝',
    link: '/volunteer-management',
    tag: 'Team'
  },
  {
    title: 'Events Calendar',
    description: 'Schedule events, shifts, and turnout operations.',
    icon: '🗓️',
    link: '/events-calendar',
    tag: 'Operations'
  },
  {
    title: 'AI Copywriting',
    description: 'Generate scripts, emails, and social copy for campaign moments.',
    icon: '✍️',
    link: '/ai-copywriting',
    tag: 'Messaging'
  },
  {
    title: 'Command Center',
    description: 'Monitor campaign health, risks, and goals in one place.',
    icon: '📊',
    link: '/analytics-reporting',
    tag: 'Strategy'
  }
];

function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadOverview = async () => {
      try {
        const data = await getCampaignOverview();
        setOverview(data);
      } catch (err) {
        setError('Unable to load live campaign metrics.');
      }
    };
    loadOverview();
  }, []);

  const metricCards = useMemo(() => {
    const kpis = overview?.kpis || {};
    return [
      {
        label: 'Raised',
        value: `$${Math.round(kpis.total_raised || 0).toLocaleString()}`,
        hint: `${kpis.active_donors || 0} active donors`
      },
      {
        label: 'Voters',
        value: `${kpis.voters_total || 0}`,
        hint: `${kpis.supporters || 0} identified supporters`
      },
      {
        label: 'Calls Pending',
        value: `${kpis.calls_pending || 0}`,
        hint: `${Math.round((kpis.call_completion_rate || 0) * 100)}% completion`
      },
      {
        label: 'Volunteers',
        value: `${kpis.volunteers_total || 0}`,
        hint: `${kpis.campaigns_active || 0} active campaigns`
      }
    ];
  }, [overview]);

  return (
    <div className="dashboard">
      <section className="dashboard-hero">
        <div className="hero-copy">
          <p className="hero-kicker">Campaign HQ</p>
          <h1>Run the campaign from one operational dashboard.</h1>
          <p className="hero-subtitle">
            Keep field, fundraising, volunteers, and messaging aligned with live campaign data.
          </p>
        </div>
        <Link className="hero-cta" to="/analytics-reporting">
          Open Command Center
        </Link>
      </section>

      {error && <div className="dashboard-error">{error}</div>}

      <section className="metric-grid">
        {metricCards.map((metric) => (
          <article key={metric.label} className="metric-card">
            <p>{metric.label}</p>
            <h2>{metric.value}</h2>
            <span>{metric.hint}</span>
          </article>
        ))}
      </section>

      <section className="focus-section">
        <h2>Today’s Priorities</h2>
        {overview?.actions?.length ? (
          <div className="focus-list">
            {overview.actions.slice(0, 3).map((action, index) => (
              <Link key={`${action.title}-${index}`} to={action.link} className="focus-item">
                <strong>{action.title}</strong>
                <p>{action.detail}</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="focus-empty">No urgent actions flagged. Keep daily cadence and monitor changes.</p>
        )}
      </section>

      <section className="features-section">
        <h2>Campaign Workspaces</h2>
        <div className="feature-grid">
          {featureCards.map((feature) => (
            <Link key={feature.title} to={feature.link} className="feature-card">
              <span className="feature-tag">{feature.tag}</span>
              <span className="feature-icon">{feature.icon}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
