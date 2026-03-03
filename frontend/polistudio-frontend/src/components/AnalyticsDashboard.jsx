import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createCampaignGoal,
  deleteCampaignGoal,
  getCampaignGoals,
  getCampaignOverview,
  updateCampaignGoal
} from '../services/campaignService';
import '../styles/AnalyticsDashboard.css';

const defaultOverview = {
  kpis: {},
  events: { upcoming: [] },
  alerts: [],
  actions: []
};

const fmtCurrency = (value = 0) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);

const fmtPercent = (value = 0) => `${Math.round(value * 100)}%`;

function AnalyticsDashboard() {
  const [overview, setOverview] = useState(defaultOverview);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [goalForm, setGoalForm] = useState({
    title: '',
    target_type: 'custom',
    target_value: '',
    current_value: 0,
    due_date: '',
    priority: 'medium',
    notes: ''
  });
  const [goalEdits, setGoalEdits] = useState({});
  const [savingGoal, setSavingGoal] = useState(false);

  const loadDashboard = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setRefreshing(true);
    setError('');
    try {
      const [overviewData, goalData] = await Promise.all([getCampaignOverview(), getCampaignGoals()]);
      setOverview(overviewData);
      setGoals(goalData);
      const edits = {};
      goalData.forEach((goal) => {
        edits[goal.id] = goal.current_value;
      });
      setGoalEdits(edits);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load campaign command center data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const kpis = overview.kpis || {};
  const kpiCards = [
    {
      label: 'Raised',
      value: fmtCurrency(kpis.total_raised),
      detail: `${kpis.active_donors || 0} active donors`
    },
    {
      label: 'Supporters',
      value: `${kpis.supporters || 0}`,
      detail: `${fmtPercent(kpis.supporter_ratio || 0)} of voter universe`
    },
    {
      label: 'Persuadables',
      value: `${kpis.persuadables || 0}`,
      detail: `${kpis.unknown_support || 0} still unknown`
    },
    {
      label: 'Volunteers',
      value: `${kpis.volunteers_total || 0}`,
      detail: `${kpis.campaigns_active || 0} active phone campaigns`
    },
    {
      label: 'Call Completion',
      value: fmtPercent(kpis.call_completion_rate || 0),
      detail: `${kpis.calls_completed || 0}/${kpis.calls_total || 0} completed`
    },
    {
      label: 'Canvass Contacts',
      value: `${kpis.canvass_contacts || 0}`,
      detail: 'Logged door interactions'
    }
  ];

  const handleCreateGoal = async (event) => {
    event.preventDefault();
    const target = Number(goalForm.target_value);
    const current = Number(goalForm.current_value || 0);
    if (!goalForm.title.trim()) {
      setError('Goal title is required.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setError('Goal target must be greater than zero.');
      return;
    }

    setSavingGoal(true);
    setError('');
    try {
      await createCampaignGoal({
        title: goalForm.title.trim(),
        target_type: goalForm.target_type,
        target_value: target,
        current_value: Number.isFinite(current) ? current : 0,
        due_date: goalForm.due_date ? new Date(`${goalForm.due_date}T23:59:59`).toISOString() : null,
        priority: goalForm.priority,
        notes: goalForm.notes.trim() || null,
        status: 'active'
      });
      setGoalForm({
        title: '',
        target_type: 'custom',
        target_value: '',
        current_value: 0,
        due_date: '',
        priority: 'medium',
        notes: ''
      });
      await loadDashboard({ silent: true });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to create goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const saveGoalProgress = async (goal) => {
    const editedValue = Number(goalEdits[goal.id]);
    if (!Number.isFinite(editedValue) || editedValue < 0) {
      setError('Progress must be a non-negative number.');
      return;
    }

    try {
      await updateCampaignGoal(goal.id, { current_value: editedValue });
      await loadDashboard({ silent: true });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update goal progress.');
    }
  };

  const removeGoal = async (goalId) => {
    if (!window.confirm('Delete this goal?')) return;
    try {
      await deleteCampaignGoal(goalId);
      setGoals((prev) => prev.filter((goal) => goal.id !== goalId));
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete goal.');
    }
  };

  if (loading) {
    return (
      <div className="analytics-dashboard">
        <div className="analytics-header">
          <h1>Campaign Command Center</h1>
          <p>Loading campaign health metrics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-dashboard">
      <div className="analytics-header">
        <div>
          <h1>Campaign Command Center</h1>
          <p>One view for fundraising, field, volunteer, and GOTV execution.</p>
        </div>
        <button className="refresh-button" onClick={() => loadDashboard({ silent: true })} disabled={refreshing}>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      <section className="kpi-grid">
        {kpiCards.map((card) => (
          <article className="kpi-card" key={card.label}>
            <p className="kpi-label">{card.label}</p>
            <h2 className="kpi-value">{card.value}</h2>
            <p className="kpi-detail">{card.detail}</p>
          </article>
        ))}
      </section>

      <section className="command-grid">
        <article className="command-card">
          <h3>Urgent Alerts</h3>
          {overview.alerts.length === 0 ? (
            <p className="empty-text">No urgent blockers detected.</p>
          ) : (
            <ul className="plain-list">
              {overview.alerts.map((alert, index) => (
                <li key={`${alert.title}-${index}`} className={`alert-row severity-${alert.severity}`}>
                  <div>
                    <strong>{alert.title}</strong>
                    <p>{alert.description}</p>
                  </div>
                  <Link to={alert.link}>Open</Link>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="command-card">
          <h3>Recommended Actions</h3>
          <ul className="plain-list">
            {overview.actions.map((action, index) => (
              <li key={`${action.title}-${index}`} className="action-row">
                <div>
                  <strong>{action.title}</strong>
                  <p>{action.detail}</p>
                </div>
                <Link to={action.link}>Go</Link>
              </li>
            ))}
          </ul>
        </article>

        <article className="command-card">
          <h3>Upcoming Events</h3>
          {overview.events?.upcoming?.length ? (
            <ul className="plain-list">
              {overview.events.upcoming.map((event) => (
                <li key={event.id} className="timeline-item">
                  <p className="timeline-date">{new Date(event.date_time).toLocaleString()}</p>
                  <strong>{event.name}</strong>
                  <p>{event.location}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-text">No upcoming events. Schedule your next touchpoint.</p>
          )}
        </article>
      </section>

      <section className="goals-section">
        <article className="command-card">
          <h3>Create Goal</h3>
          <form className="goal-form" onSubmit={handleCreateGoal}>
            <input
              type="text"
              value={goalForm.title}
              placeholder="Goal title"
              onChange={(event) => setGoalForm((prev) => ({ ...prev, title: event.target.value }))}
              required
            />
            <div className="goal-form-row">
              <select
                value={goalForm.target_type}
                onChange={(event) => setGoalForm((prev) => ({ ...prev, target_type: event.target.value }))}
              >
                <option value="custom">Custom</option>
                <option value="donations">Donations</option>
                <option value="calls">Calls</option>
                <option value="supporters">Supporters</option>
                <option value="volunteers">Volunteers</option>
                <option value="events">Events</option>
              </select>
              <select
                value={goalForm.priority}
                onChange={(event) => setGoalForm((prev) => ({ ...prev, priority: event.target.value }))}
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>
            <div className="goal-form-row">
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Target"
                value={goalForm.target_value}
                onChange={(event) => setGoalForm((prev) => ({ ...prev, target_value: event.target.value }))}
                required
              />
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Current"
                value={goalForm.current_value}
                onChange={(event) => setGoalForm((prev) => ({ ...prev, current_value: event.target.value }))}
              />
            </div>
            <input
              type="date"
              value={goalForm.due_date}
              onChange={(event) => setGoalForm((prev) => ({ ...prev, due_date: event.target.value }))}
            />
            <textarea
              rows="3"
              placeholder="Notes (optional)"
              value={goalForm.notes}
              onChange={(event) => setGoalForm((prev) => ({ ...prev, notes: event.target.value }))}
            />
            <button type="submit" disabled={savingGoal}>
              {savingGoal ? 'Saving...' : 'Add Goal'}
            </button>
          </form>
        </article>

        <article className="command-card">
          <h3>Active Goals</h3>
          {goals.length === 0 ? (
            <p className="empty-text">No goals set yet.</p>
          ) : (
            <ul className="plain-list goals-list">
              {goals.map((goal) => {
                const progress = goal.progress_percentage ?? 0;
                return (
                  <li key={goal.id} className="goal-item">
                    <div className="goal-header">
                      <strong>{goal.title}</strong>
                      <span className={`goal-status status-${goal.status}`}>{goal.status.replace('_', ' ')}</span>
                    </div>
                    <p className="goal-meta">
                      {goal.current_value}/{goal.target_value} {goal.target_type}
                      {goal.due_date ? ` · due ${new Date(goal.due_date).toLocaleDateString()}` : ''}
                    </p>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${Math.min(100, progress)}%` }} />
                    </div>
                    <div className="goal-edit-row">
                      <input
                        type="number"
                        min="0"
                        value={goalEdits[goal.id] ?? goal.current_value}
                        onChange={(event) =>
                          setGoalEdits((prev) => ({
                            ...prev,
                            [goal.id]: event.target.value
                          }))
                        }
                      />
                      <button onClick={() => saveGoalProgress(goal)}>Update</button>
                      <button className="danger" onClick={() => removeGoal(goal.id)}>
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}

export default AnalyticsDashboard;
