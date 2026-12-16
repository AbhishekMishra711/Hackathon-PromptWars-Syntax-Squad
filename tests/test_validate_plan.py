import os
import sys
import unittest

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PYTHON_DIR = os.path.join(ROOT_DIR, "python")
if PYTHON_DIR not in sys.path:
    sys.path.insert(0, PYTHON_DIR)

from validate_plan import parse_minutes, validate_plan  # noqa: E402


class TestValidatePlan(unittest.TestCase):
    def _base_valid_payload(self):
        return {
            "input": {
                "budget": 50000,
                "currency": "INR",
                "contingencyPercent": 10,
                "startTime": "10:00",
                "endTime": "16:00",
            },
            "plan": {
                "budgetSplit": [
                    {"category": "Venue", "allocatedAmount": 15000},
                    {"category": "Catering", "allocatedAmount": 20000},
                    {"category": "AV & Sound", "allocatedAmount": 10000},
                    {"category": "Contingency Buffer", "allocatedAmount": 5000},
                ],
                "schedule": [
                    {"startTime": "09:30", "endTime": "10:00", "title": "Setup"},
                    {"startTime": "10:00", "endTime": "12:00", "title": "Morning Session"},
                    {"startTime": "12:00", "endTime": "13:00", "title": "Lunch"},
                    {"startTime": "13:00", "endTime": "16:00", "title": "Afternoon Workshop"},
                ],
                "checklist": [{"task": f"Task {i}"} for i in range(6)],
            },
        }

    def test_valid_plan_passes_with_zero_issues(self):
        res = validate_plan(self._base_valid_payload())
        self.assertTrue(res["withinBudget"])
        self.assertEqual(res["totalAllocated"], 50000.0)
        self.assertEqual(res["issues"], [])

    def test_detects_budget_overspend(self):
        payload = self._base_valid_payload()
        payload["plan"]["budgetSplit"][1]["allocatedAmount"] = 30000
        res = validate_plan(payload)
        self.assertFalse(res["withinBudget"])
        self.assertEqual(res["totalAllocated"], 60000.0)
        ids = [i["id"] for i in res["issues"]]
        self.assertIn("py-budget-overspend", ids)

    def test_detects_schedule_overlap(self):
        payload = self._base_valid_payload()
        payload["plan"]["schedule"][2]["startTime"] = "11:30"
        res = validate_plan(payload)
        ids = [i["id"] for i in res["issues"]]
        self.assertTrue(any(i.startswith("py-overlap-") for i in ids))

    def test_detects_invalid_time_order(self):
        payload = self._base_valid_payload()
        payload["plan"]["schedule"][0] = {
            "startTime": "10:30",
            "endTime": "10:00",
            "title": "Broken",
        }
        res = validate_plan(payload)
        ids = [i["id"] for i in res["issues"]]
        self.assertIn("py-time-order-1", ids)

    def test_detects_missing_contingency_buffer(self):
        payload = self._base_valid_payload()
        payload["plan"]["budgetSplit"] = payload["plan"]["budgetSplit"][:3]
        res = validate_plan(payload)
        ids = [i["id"] for i in res["issues"]]
        self.assertIn("py-budget-buffer", ids)

    def test_parse_minutes(self):
        self.assertEqual(parse_minutes("09:30"), 570)
        self.assertEqual(parse_minutes("23:59"), 1439)
        self.assertIsNone(parse_minutes("25:00"))
        self.assertIsNone(parse_minutes("invalid"))

    def test_detects_nested_spanning_overlap(self):
        payload = self._base_valid_payload()
        payload["plan"]["schedule"] = [
            {"startTime": "09:30", "endTime": "14:00", "title": "Long Block"},
            {"startTime": "10:00", "endTime": "10:30", "title": "Nested 1"},
            {"startTime": "11:00", "endTime": "12:00", "title": "Nested 2"},
            {"startTime": "14:00", "endTime": "16:00", "title": "Wrap-up"},
        ]
        res = validate_plan(payload)
        overlap_ids = [i["id"] for i in res["issues"] if i["id"].startswith("py-overlap-")]
        self.assertEqual(len(overlap_ids), 2)

    def test_explicit_zero_contingency_does_not_require_buffer(self):
        payload = self._base_valid_payload()
        payload["input"]["contingencyPercent"] = 0
        payload["plan"]["budgetSplit"] = payload["plan"]["budgetSplit"][:3]
        res = validate_plan(payload)
        ids = [i["id"] for i in res["issues"]]
        self.assertNotIn("py-budget-buffer", ids)

    def test_handles_malformed_non_dict_entries(self):
        payload = self._base_valid_payload()
        payload["plan"]["budgetSplit"].append(None)
        payload["plan"]["schedule"].append("bad-entry")
        res = validate_plan(payload)
        self.assertTrue(res["withinBudget"])


if __name__ == "__main__":
    unittest.main()
