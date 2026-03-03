from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import (
    CampaignGoal,
    CanvassingLog,
    Donor,
    Event,
    PhoneBankingCampaign,
    PhoneContact,
    User,
    Volunteer,
    Voter,
)
from schemas import CampaignGoalCreate, CampaignGoalRead, CampaignGoalUpdate

router = APIRouter(prefix="/campaign", tags=["campaign"])


def _ratio(numerator: float, denominator: float) -> float:
    return round((numerator / denominator), 3) if denominator else 0.0


def _goal_progress_percentage(goal: CampaignGoal) -> float:
    if not goal.target_value or goal.target_value <= 0:
        return 0.0
    return round(min(100.0, (goal.current_value / goal.target_value) * 100), 1)


def _normalize_goal_status(goal: CampaignGoal) -> None:
    now = datetime.utcnow()
    if goal.target_value and goal.current_value >= goal.target_value:
        goal.status = "completed"
        return
    if goal.due_date and goal.due_date < now and goal.current_value < goal.target_value:
        goal.status = "at_risk"
        return
    if goal.status == "completed":
        goal.status = "active"


def _serialize_event(event: Event) -> dict[str, Any]:
    return {
        "id": event.id,
        "name": event.name,
        "date_time": event.date_time.isoformat(),
        "location": event.location,
        "type": event.type,
        "description": event.description,
    }


def _serialize_goal(goal: CampaignGoal) -> dict[str, Any]:
    return {
        "id": goal.id,
        "title": goal.title,
        "target_type": goal.target_type,
        "target_value": goal.target_value,
        "current_value": goal.current_value,
        "due_date": goal.due_date.isoformat() if goal.due_date else None,
        "priority": goal.priority,
        "status": goal.status,
        "notes": goal.notes,
        "created_at": goal.created_at.isoformat(),
        "progress_percentage": _goal_progress_percentage(goal),
    }


@router.get("/overview")
def get_campaign_overview(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    now = datetime.utcnow()

    voter_query = db.query(Voter).filter(Voter.user_id == current_user.id)
    total_voters = voter_query.count()
    supporters = voter_query.filter(Voter.support_level >= 4).count()
    persuadables = voter_query.filter(Voter.support_level.in_([2, 3])).count()
    unknown_support = voter_query.filter(
        (Voter.support_level == 0) | (Voter.support_level.is_(None))
    ).count()

    volunteers_total = db.query(Volunteer).filter(Volunteer.user_id == current_user.id).count()

    donors = db.query(Donor).filter(Donor.user_id == current_user.id).all()
    total_raised = round(sum(d.amount_donated or 0 for d in donors), 2)
    active_donors = len([d for d in donors if (d.amount_donated or 0) > 0])
    average_donation = round((total_raised / active_donors), 2) if active_donors else 0.0

    campaign_query = db.query(PhoneBankingCampaign).filter(
        PhoneBankingCampaign.user_id == current_user.id
    )
    total_campaigns = campaign_query.count()
    active_campaigns = campaign_query.filter(PhoneBankingCampaign.active.is_(True)).count()

    campaign_ids = [cid for (cid,) in campaign_query.with_entities(PhoneBankingCampaign.id).all()]
    if campaign_ids:
        contacts_query = db.query(PhoneContact).filter(PhoneContact.campaign_id.in_(campaign_ids))
        total_calls = contacts_query.count()
        pending_calls = contacts_query.filter(
            (PhoneContact.status == "pending") | (PhoneContact.status.is_(None))
        ).count()
        completed_calls = total_calls - pending_calls
    else:
        total_calls = 0
        pending_calls = 0
        completed_calls = 0

    call_completion_rate = _ratio(completed_calls, total_calls)

    total_canvass_contacts = db.query(CanvassingLog).filter(
        CanvassingLog.user_id == current_user.id
    ).count()

    upcoming_events_query = (
        db.query(Event)
        .filter(Event.user_id == current_user.id, Event.date_time >= now)
        .order_by(Event.date_time.asc())
    )
    upcoming_events = upcoming_events_query.limit(5).all()
    upcoming_events_next_week = upcoming_events_query.filter(
        Event.date_time <= now + timedelta(days=7)
    ).count()

    goals = (
        db.query(CampaignGoal)
        .filter(CampaignGoal.user_id == current_user.id)
        .order_by(CampaignGoal.due_date.asc().nullslast(), CampaignGoal.created_at.desc())
        .all()
    )
    goals_payload = [_serialize_goal(goal) for goal in goals]

    alerts = []
    actions = []

    if upcoming_events_next_week == 0:
        alerts.append(
            {
                "severity": "medium",
                "title": "No events scheduled next 7 days",
                "description": "Add at least one rally, fundraiser, or volunteer shift for this week.",
                "link": "/events-calendar",
            }
        )
        actions.append(
            {
                "title": "Schedule a field event",
                "detail": "A week without events usually slows volunteer momentum.",
                "link": "/events-calendar",
                "priority": "high",
            }
        )

    if total_voters >= 100 and volunteers_total < 5:
        alerts.append(
            {
                "severity": "high",
                "title": "Volunteer bench is thin",
                "description": "You have a large voter list but fewer than 5 volunteers.",
                "link": "/volunteer-management",
            }
        )
        actions.append(
            {
                "title": "Run a volunteer recruitment push",
                "detail": "Target supporters with support level 4-5 for volunteer asks.",
                "link": "/volunteer-management",
                "priority": "high",
            }
        )

    if total_calls > 0 and call_completion_rate < 0.4:
        alerts.append(
            {
                "severity": "high",
                "title": "Phone banking backlog",
                "description": f"{pending_calls} calls are still pending across active campaigns.",
                "link": "/phone-banking",
            }
        )
        actions.append(
            {
                "title": "Launch a 48-hour call blitz",
                "detail": "Clear pending calls before they go stale.",
                "link": "/phone-banking",
                "priority": "high",
            }
        )

    supporter_ratio = _ratio(supporters, total_voters)
    if total_voters >= 50 and supporter_ratio < 0.3:
        alerts.append(
            {
                "severity": "medium",
                "title": "Low identified supporter share",
                "description": "Supporter share is below 30%. Increase persuasion canvassing.",
                "link": "/door-knocking",
            }
        )
        actions.append(
            {
                "title": "Focus door-knocking on persuadables",
                "detail": "Prioritize support levels 2-3 to move voters into supporter status.",
                "link": "/door-knocking",
                "priority": "medium",
            }
        )

    if total_raised < 2500 and total_voters >= 100:
        actions.append(
            {
                "title": "Start a small-dollar donor sprint",
                "detail": "Fundraising is behind pace for the current voter universe.",
                "link": "/donor-tracking",
                "priority": "medium",
            }
        )

    if not actions:
        actions.append(
            {
                "title": "Keep momentum with daily check-ins",
                "detail": "No urgent blockers detected. Review dashboard goals and maintain cadence.",
                "link": "/analytics-reporting",
                "priority": "low",
            }
        )

    return {
        "generated_at": now.isoformat(),
        "kpis": {
            "voters_total": total_voters,
            "supporters": supporters,
            "persuadables": persuadables,
            "unknown_support": unknown_support,
            "supporter_ratio": supporter_ratio,
            "volunteers_total": volunteers_total,
            "donors_total": len(donors),
            "active_donors": active_donors,
            "total_raised": total_raised,
            "average_donation": average_donation,
            "campaigns_total": total_campaigns,
            "campaigns_active": active_campaigns,
            "calls_total": total_calls,
            "calls_pending": pending_calls,
            "calls_completed": completed_calls,
            "call_completion_rate": call_completion_rate,
            "canvass_contacts": total_canvass_contacts,
        },
        "events": {
            "upcoming_count_next_week": upcoming_events_next_week,
            "upcoming": [_serialize_event(event) for event in upcoming_events],
        },
        "alerts": alerts,
        "actions": actions[:5],
        "goals": goals_payload[:6],
    }


@router.get("/goals")
def list_campaign_goals(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    goals = (
        db.query(CampaignGoal)
        .filter(CampaignGoal.user_id == current_user.id)
        .order_by(CampaignGoal.due_date.asc().nullslast(), CampaignGoal.created_at.desc())
        .all()
    )
    return [_serialize_goal(goal) for goal in goals]


@router.post("/goals", response_model=CampaignGoalRead)
def create_campaign_goal(
    goal: CampaignGoalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db_goal = CampaignGoal(**goal.dict(), user_id=current_user.id)
    _normalize_goal_status(db_goal)

    db.add(db_goal)
    db.commit()
    db.refresh(db_goal)
    return db_goal


@router.patch("/goals/{goal_id}", response_model=CampaignGoalRead)
def update_campaign_goal(
    goal_id: int,
    goal_update: CampaignGoalUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db_goal = (
        db.query(CampaignGoal)
        .filter(CampaignGoal.id == goal_id, CampaignGoal.user_id == current_user.id)
        .first()
    )
    if not db_goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    for key, value in goal_update.dict(exclude_unset=True).items():
        setattr(db_goal, key, value)

    _normalize_goal_status(db_goal)

    db.commit()
    db.refresh(db_goal)
    return db_goal


@router.delete("/goals/{goal_id}")
def delete_campaign_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db_goal = (
        db.query(CampaignGoal)
        .filter(CampaignGoal.id == goal_id, CampaignGoal.user_id == current_user.id)
        .first()
    )
    if not db_goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    db.delete(db_goal)
    db.commit()
    return {"message": "Goal deleted"}
