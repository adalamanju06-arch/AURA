import json
import unittest

from backend.calculations import calculate
from backend.verification import validate_review


class Calculator(unittest.TestCase):
    def test_exact_results(self):
        examples = {
            "Calculate the total and average of 12, 18, and 30.": "Total: 60  \nAverage: 20",
            "What is the sum of 0.1, 0.2 and -0.03?": "Sum: 0.27",
            "Median, min, max and count of -4, 2, 12, 0": "Median: 1  \nMin: -4  \nMax: 12  \nCount: 4",
            "Mean of 1, 2, 2": "Mean: 5/3",
            "What is 12.5% of 48?": "6",
            "25 percent of -100": "-25",
            "Calculate (5.25 - 1.05) × 2 + 1 / 4": "8.65",
            "0.1 + 0.2": "0.3",
            "Find the average of 1, 2, 3. Return only the number.": "2",
            "1/3 * 3": "1",
        }
        for prompt, expected in examples.items():
            with self.subTest(prompt=prompt):
                self.assertEqual(calculate(prompt).answer, expected)

    def test_no_guessing_or_code_execution(self):
        for prompt in ("Compare revenues for 2024 and 2025", "Sum of 1,000 and 2,000",
                       "Compute 2+3 and explain your answer", "Average of 1 and 3 in JSON",
                       "Calculate abs(-3)", "1e9999 + 1", "2**100000", "2//3",
                       "Calculate " + "(" * 200 + "4+2" + ")" * 200,
                       "sum of 12, 15 and 16. Also calculate the median."):
            with self.subTest(prompt=prompt):
                self.assertIsNone(calculate(prompt))

    def test_division_by_zero_is_never_verified(self):
        result = calculate("12 / (3-3)")
        self.assertFalse(result.valid)
        self.assertIn("division by zero", result.answer)


class ReviewContract(unittest.TestCase):
    def test_invalid_or_unsubstantiated_decisions(self):
        rejection = {"pass": False, "feedback": "Missing result", "requirement": "report", "evidence": "draft"}
        for changes in ({"pass": 1}, {"pass": "false"}, {"feedback": " "}, {"evidence": "invented"},
                        {"requirement": "unsupported"}, {"extra": True}, {"pass": True}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                validate_review(json.dumps(rejection | changes), "Write a report", "First draft")
        with self.assertRaises(ValueError):
            validate_review('{"pass":true,"pass":false,"feedback":"ok","requirement":"a","evidence":"b"}',
                            "a", "b")
