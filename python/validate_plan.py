import json
import re
import sys
from typing import Any, Dict, List, Optional, Tuple


TIME_RE = re.compile(r"^([01]?\d|2[0-3]):([0-5]\d)$")


def parse_minutes(value: str) -> Optional[int]:
    match = TIME_RE.match((value or "").strip())
    if not match:
        return None
    return int(match.group(1)) * 60 + int(match.group(2))


def validate_plan(payload: Dict[str, Any]) -> Dict[str, Any]:
    event_input = payload.get("input") or {}
    plan = payload.get("plan") or {}

    budget_limit = float(event_input.get("budget") or 0)
    currency = str(event_input.get("currency") or "INR")
    contingency_pct = float(event_input.get("contingencyPercent") or 10)
    event_start = parse_minutes(str(event_input.get("startTime") or ""))
    event_end = parse_minutes(str(event_input.get("endTime") or ""))

    issues: List[Dict[str, str]] = []

    # 1. Verify budget sum in Python
    budget_items = plan.get("budgetSplit") or []
    total_allocated = 0.0
    buffer_amount = 0.0
    for idx, item in enumerate(budget_items):
        raw_amt = item.get("allocatedAmount", 0)
        try:
            amt = float(raw_amt)
        except (TypeError, ValueError):
            amt = -1.0
        if amt < 0:
            issues.append(
                {
                    "id": f"py-budget-neg-{idx + 1}",
                    "problem": f"Budget category '{item.get('category', 'Unknown')}' has a negative amount ({raw_amt}).",
                    "fix": "Set all category amounts to 0 or a positive number.",
                    "source": "CodeValidator",
                }
            )
        else:
            total_allocated += amt
            if re.search(r"buffer|contingency|emergency|reserve", str(item.get("category", "")), re.I):
                buffer_amount += amt

    if len(budget_items) < 3:
        issues.append(
            {
                "id": "py-budget-categories",
                "problem": f"Budget only lists {len(budget_items)} categories.",
                "fix": "Split the budget into realistic categories including a contingency buffer.",
                "source": "CodeValidator",
            }
        )

    if total_allocated > budget_limit:
        over_by = round(total_allocated - budget_limit, 2)
        issues.append(
            {
                "id": "py-budget-overspend",
                "problem": f"Total planned spend ({currency} {total_allocated:,.0f}) is {currency} {over_by:,.0f} over budget ({currency} {budget_limit:,.0f}).",
                "fix": f"Reduce category allocations so the total is at most {currency} {budget_limit:,.0f}.",
                "source": "CodeValidator",
            }
        )

    if contingency_pct > 0 and buffer_amount <= 0:
        issues.append(
            {
                "id": "py-budget-buffer",
                "problem": f"No contingency buffer included (expected around {contingency_pct:.0f}%).",
                "fix": f"Add a contingency buffer category of roughly {contingency_pct:.0f}% within the total budget.",
                "source": "CodeValidator",
            }
        )

    # 2. Verify schedule order, bounds, and overlaps in Python
    schedule = plan.get("schedule") or []
    if len(schedule) < 4:
        issues.append(
            {
                "id": "py-schedule-short",
                "problem": f"Schedule only has {len(schedule)} blocks.",
                "fix": "Include setup, main sessions or activities, breaks, and wrap-up blocks.",
                "source": "CodeValidator",
            }
        )

    valid_slots: List[Tuple[int, int, Dict[str, Any]]] = []
    for idx, slot in enumerate(schedule):
        title = str(slot.get("title") or f"Block {idx + 1}")
        start_str = str(slot.get("startTime") or "")
        end_str = str(slot.get("endTime") or "")
        start_min = parse_minutes(start_str)
        end_min = parse_minutes(end_str)

        if start_min is None or end_min is None:
            issues.append(
                {
                    "id": f"py-time-format-{idx + 1}",
                    "problem": f"Schedule block '{title}' has invalid time format ({start_str} - {end_str}).",
                    "fix": "Use 24-hour HH:MM format for startTime and endTime.",
                    "source": "CodeValidator",
                }
            )
            continue

        if end_min <= start_min:
            issues.append(
                {
                    "id": f"py-time-order-{idx + 1}",
                    "problem": f"Schedule block '{title}' ends at or before it starts ({start_str} - {end_str}).",
                    "fix": "Set endTime later than startTime.",
                    "source": "CodeValidator",
                }
            )
            continue

        if event_start is not None and event_end is not None and event_end > event_start:
            # Allow 60 min setup before startTime and 45 min wrap-up after endTime
            if start_min < event_start - 90 or end_min > event_end + 60:
                issues.append(
                    {
                        "id": f"py-time-bounds-{idx + 1}",
                        "problem": f"'{title}' ({start_str}-{end_str}) falls well outside the event window ({event_input.get('startTime')}-{event_input.get('endTime')}).",
                        "fix": "Keep schedule blocks aligned with the stated start and end times (plus reasonable setup/teardown).",
                        "source": "CodeValidator",
                    }
                )

        valid_slots.append((start_min, end_min, slot))

    valid_slots.sort(key=lambda entry: entry[0])
    for i in range(1, len(valid_slots)):
        prev_start, prev_end, prev_slot = valid_slots[i - 1]
        curr_start, curr_end, curr_slot = valid_slots[i]
        if curr_start < prev_end:
            issues.append(
                {
                    "id": f"py-overlap-{i}",
                    "problem": (
                        f"{curr_slot.get('title')} ({curr_slot.get('startTime')}-{curr_slot.get('endTime')}) "
                        f"overlaps {prev_slot.get('title')} ({prev_slot.get('startTime')}-{prev_slot.get('endTime')})."
                    ),
                    "fix": "Adjust timings so blocks run sequentially without overlapping.",
                    "source": "CodeValidator",
                }
            )

    # 3. Verify checklist has sufficient tasks
    checklist = plan.get("checklist") or []
    if len(checklist) < 6:
        issues.append(
            {
                "id": "py-checklist-short",
                "problem": f"Checklist only contains {len(checklist)} items.",
                "fix": "Add at least 6-10 practical tasks covering pre-event, day-of, and post-event.",
                "source": "CodeValidator",
            }
        )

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
