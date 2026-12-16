import json
import re
import sys
from typing import Any, Dict, List, Optional, Tuple


TIME_RE = re.compile(r"^([01]?\d|2[0-3]):([0-5]\d)$")
BUFFER_CATEGORY_RE = re.compile(r"buffer|contingency|emergency|reserve", re.I)


def _to_float(value: Any, default: float) -> float:
    """Parse a numeric value safely, returning default on None or invalid input."""
    if value is None:
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def parse_minutes(value: str) -> Optional[int]:
    """Convert 24-hour HH:MM text to minutes since midnight, or None if invalid."""
    match = TIME_RE.match((value or "").strip())
    if not match:
        return None
    return int(match.group(1)) * 60 + int(match.group(2))


def _make_issue(issue_id: str, problem: str, fix: str) -> Dict[str, str]:
    return {
        "id": issue_id,
        "problem": problem,
        "fix": fix,
        "source": "CodeValidator",
    }


def _validate_budget(
    budget_items: List[Any],
    budget_limit: float,
    currency: str,
    contingency_pct: float,
    issues: List[Dict[str, str]],
) -> float:
    total_allocated = 0.0
    buffer_amount = 0.0
    for idx, item in enumerate(budget_items):
        if not isinstance(item, dict):
            continue
        raw_amt = item.get("allocatedAmount", 0)
        amt = _to_float(raw_amt, -1.0)
        if amt < 0:
            issues.append(
                _make_issue(
                    f"py-budget-neg-{idx + 1}",
                    f"Budget category '{item.get('category', 'Unknown')}' has a negative amount ({raw_amt}).",
                    "Set all category amounts to 0 or a positive number.",
                )
            )
        else:
            total_allocated += amt
            if BUFFER_CATEGORY_RE.search(str(item.get("category", ""))):
                buffer_amount += amt

    if len(budget_items) < 3:
        issues.append(
            _make_issue(
                "py-budget-categories",
                f"Budget only lists {len(budget_items)} categories.",
                "Split the budget into realistic categories including a contingency buffer.",
            )
        )

    if total_allocated > budget_limit:
        over_by = round(total_allocated - budget_limit, 2)
        issues.append(
            _make_issue(
                "py-budget-overspend",
                f"Total planned spend ({currency} {total_allocated:,.0f}) is {currency} {over_by:,.0f} over budget ({currency} {budget_limit:,.0f}).",
                f"Reduce category allocations so the total is at most {currency} {budget_limit:,.0f}.",
            )
        )

    if contingency_pct > 0 and buffer_amount <= 0:
        issues.append(
            _make_issue(
                "py-budget-buffer",
                f"No contingency buffer included (expected around {contingency_pct:.0f}%).",
                f"Add a contingency buffer category of roughly {contingency_pct:.0f}% within the total budget.",
            )
        )

    return total_allocated


def _validate_schedule(
    schedule: List[Any],
    event_input: Dict[str, Any],
    event_start: Optional[int],
    event_end: Optional[int],
    issues: List[Dict[str, str]],
) -> None:
    if len(schedule) < 4:
        issues.append(
            _make_issue(
                "py-schedule-short",
                f"Schedule only has {len(schedule)} blocks.",
                "Include setup, main sessions or activities, breaks, and wrap-up blocks.",
            )
        )

    valid_slots: List[Tuple[int, int, Dict[str, Any]]] = []
    for idx, slot in enumerate(schedule):
        if not isinstance(slot, dict):
            continue
        title = str(slot.get("title") or f"Block {idx + 1}")
        start_str = str(slot.get("startTime") or "")
        end_str = str(slot.get("endTime") or "")
        start_min = parse_minutes(start_str)
        end_min = parse_minutes(end_str)

        if start_min is None or end_min is None:
            issues.append(
                _make_issue(
                    f"py-time-format-{idx + 1}",
                    f"Schedule block '{title}' has invalid time format ({start_str} - {end_str}).",
                    "Use 24-hour HH:MM format for startTime and endTime.",
                )
            )
            continue

        if end_min <= start_min:
            issues.append(
                _make_issue(
                    f"py-time-order-{idx + 1}",
                    f"Schedule block '{title}' ends at or before it starts ({start_str} - {end_str}).",
                    "Set endTime later than startTime.",
                )
            )
            continue

        if event_start is not None and event_end is not None and event_end > event_start:
            # Allow 90 min setup before startTime and 60 min wrap-up after endTime
            if start_min < event_start - 90 or end_min > event_end + 60:
                issues.append(
                    _make_issue(
                        f"py-time-bounds-{idx + 1}",
                        f"'{title}' ({start_str}-{end_str}) falls well outside the event window ({event_input.get('startTime')}-{event_input.get('endTime')}).",
                        "Keep schedule blocks aligned with the stated start and end times (plus reasonable setup/teardown).",
                    )
                )

        valid_slots.append((start_min, end_min, slot))

    valid_slots.sort(key=lambda entry: (entry[0], entry[1]))
    if not valid_slots:
        return

    # Track the latest end time seen so far so nested/spanning blocks catch all overlaps.
    max_end = valid_slots[0][1]
    max_end_slot = valid_slots[0][2]
    for i in range(1, len(valid_slots)):
        curr_start, curr_end, curr_slot = valid_slots[i]
        if curr_start < max_end:
            issues.append(
                _make_issue(
                    f"py-overlap-{i}",
                    (
                        f"{curr_slot.get('title')} ({curr_slot.get('startTime')}-{curr_slot.get('endTime')}) "
                        f"overlaps {max_end_slot.get('title')} ({max_end_slot.get('startTime')}-{max_end_slot.get('endTime')})."
                    ),
                    "Adjust timings so blocks run sequentially without overlapping.",
                )
            )
        if curr_end > max_end:
            max_end = curr_end
            max_end_slot = curr_slot


def _validate_checklist(checklist: List[Any], issues: List[Dict[str, str]]) -> None:
    if len(checklist) < 6:
        issues.append(
            _make_issue(
                "py-checklist-short",
                f"Checklist only contains {len(checklist)} items.",
                "Add at least 6-10 practical tasks covering pre-event, day-of, and post-event.",
            )
        )


def validate_plan(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate budget totals, schedule ordering/overlaps, and checklist completeness."""
    if not isinstance(payload, dict):
        payload = {}
    event_input = payload.get("input") if isinstance(payload.get("input"), dict) else {}
    plan = payload.get("plan") if isinstance(payload.get("plan"), dict) else {}

    budget_limit = _to_float(event_input.get("budget"), 0.0)
    currency = str(event_input.get("currency") or "INR")
    contingency_pct = _to_float(event_input.get("contingencyPercent"), 10.0)
    event_start = parse_minutes(str(event_input.get("startTime") or ""))
    event_end = parse_minutes(str(event_input.get("endTime") or ""))

    issues: List[Dict[str, str]] = []

    budget_items = plan.get("budgetSplit") if isinstance(plan.get("budgetSplit"), list) else []
    total_allocated = _validate_budget(
        budget_items, budget_limit, currency, contingency_pct, issues
    )

    schedule = plan.get("schedule") if isinstance(plan.get("schedule"), list) else []
    _validate_schedule(schedule, event_input, event_start, event_end, issues)

    checklist = plan.get("checklist") if isinstance(plan.get("checklist"), list) else []
    _validate_checklist(checklist, issues)

    return {
        "totalAllocated": round(total_allocated, 2),
        "withinBudget": total_allocated <= budget_limit,
        "issues": issues,
    }


if __name__ == "__main__":
    raw = sys.stdin.read()
    data = json.loads(raw) if raw.strip() else {}
    result = validate_plan(data)
    print(json.dumps(result))
