"""Exact checks for self-contained numerical requests. Never run user code."""

import ast
import operator
import re
from dataclasses import dataclass
from decimal import Decimal, localcontext
from fractions import Fraction
from statistics import median

NUMBER = r"(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)"
SIGNED = rf"[+-]?{NUMBER}"
SEPARATOR = r"(?:\s*,\s*(?:and\s+)?|\s+and\s+)"
OPERATIONS = {
    "total": sum, "sum": sum,
    "mean": lambda xs: sum(xs) / len(xs),
    "median": median,
    "min": min, "max": max, "count": len,
}
OPERATIONS.update(average=OPERATIONS["mean"], minimum=min, maximum=max)
METRIC = r"(?:the\s+)?(?:" + "|".join(OPERATIONS) + ")"
LIST = re.compile(
    rf"(?P<metrics>{METRIC}(?:{SEPARATOR}{METRIC})*)"
    rf"(?:\s+(?:of|for)|\s*:)\s*(?P<values>{SIGNED}(?:{SEPARATOR}{SIGNED})*)"
)
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def expression(source: str) -> Fraction:
    """Use Python's precedence rules on a small allowlist of arithmetic syntax."""
    source = source.replace("×", "*").replace("÷", "/").replace("−", "-")
    if not re.fullmatch(r"[0-9.()+*/ \-]{1,256}", source):
        raise ValueError("Unsupported expression")
    tree = ast.parse(source, mode="eval")
    if not any(isinstance(node, ast.BinOp) for node in ast.walk(tree)):
        raise ValueError("Expected an arithmetic operation")
    if sum(1 for _ in ast.walk(tree)) > 128:
        raise ValueError("Expression too large")

    def visit(node):
        if isinstance(node, ast.Constant):
            literal = ast.get_source_segment(source, node)
            if re.fullmatch(NUMBER, literal):
                return Fraction(literal)
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
            n = visit(node.operand)
            return -n if isinstance(node.op, ast.USub) else n
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            return OPS[type(node.op)](visit(node.left), visit(node.right))
        raise ValueError("Unsupported operator")

    return visit(tree.body)


def display(value):
    """Keep repeating decimals exact instead of silently rounding them."""
    n = Fraction(value)
    divisor = n.denominator
    for factor in (2, 5):
        while divisor % factor == 0:
            divisor //= factor
    if divisor != 1:
        return str(n)
    with localcontext() as ctx:
        ctx.prec = len(str(abs(n.numerator))) + n.denominator.bit_length()
        return format(Decimal(n.numerator) / Decimal(n.denominator), "f")


@dataclass(frozen=True)
class Calculation:
    answer: str
    evidence: str
    valid: bool = True


def calculate(prompt: str) -> Calculation | None:
    """Only take ownership if the entire objective fits a supported grammar."""
    request = " ".join(prompt.lower().split())
    request = re.sub(r"^(?:[a-z -]{1,40} )?(?:check|test):\s*", "", request)
    request = re.sub(r"^(?:please )?(?:calculate|compute|find|evaluate|what is|what are|what's)(?:\s*:\s*|\s+)", "", request)
    request = request.removesuffix("?").removesuffix(".")
    parts = re.split(r"[.?] (?=(?:give|return|provide|output) )", request, maxsplit=1)
    body = parts[0]
    if len(parts) == 2 and not re.fullmatch(
        r"(?:give|return|provide|output) (?:only |just )?(?:the )?(?:two )?(?:labelled |labeled )?"
        r"(?:numbers?|results?|answers?)(?: only)?", parts[1]
    ):
        return None
    if not body or len(body) > 1000:
        return None
    match = LIST.fullmatch(body)
    if match:
        values = match["values"]
        # An unspaced comma followed by three digits can be a thousands separator.
        if re.search(r",\d{3}\b", values):
            return None
        numbers = [Fraction(x) for x in re.split(SEPARATOR, values)]
        labels = [m.removeprefix("the ") for m in re.split(SEPARATOR, match["metrics"])]
        if len(set(labels)) != len(labels) or len(labels) > 8:
            return None
        if len(parts) == 2 and "two " in parts[1] and len(labels) != 2:
            return None
        results = [display(OPERATIONS[label](numbers)) for label in labels]
        lines = [f"{label.capitalize()}: {result}" for label, result in zip(labels, results)]
        bare = len(parts) == 2 and "label" not in parts[1]
        return Calculation("  \n".join(results if bare else lines),
                           f"Inputs ({len(numbers)}): {values}\n" + "\n".join(lines))

    if len(parts) == 2 and ("two " in parts[1] or "label" in parts[1]):
        return None
    percent = re.fullmatch(rf"({SIGNED})\s*(?:%|percent) of ({SIGNED})", body)
    if percent:
        value = Fraction(percent[1]) * Fraction(percent[2]) / 100
    else:
        try:
            value = expression(body)
        except ZeroDivisionError:
            return Calculation("Undefined (division by zero).", body + " divides by zero.", False)
        except (SyntaxError, ValueError):
            return None
    return Calculation(display(value), f"{body} = {display(value)}")
