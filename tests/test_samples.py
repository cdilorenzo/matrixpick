"""Run with python tests/test_samples.py. Needs Python 3.9+ and PyYAML.
Only execute the selector step of these three reviewed, unmodified examples.
This test deliberately does not trigger GitHub Actions or access repositories.
"""
import hashlib, itertools, json, os, tempfile
from pathlib import Path
from unittest.mock import patch
import yaml

CASES = {
    "services": ("e244ffc5b18bd6ff8255d84c7cb3abc38f3673530e4a7665896e01df773a3fff",
                 ["api web payments", "api ios android", "worker", "notifications", "search", "reporting"]),
    "oshi": ("26a6226c1d69b7ffd6efa92112ca0efd50b968bb08d1824b41d651bf9fd0c2e3",
             "linux macos windows freebsd openbsd netbsd aix openindiana".split()),
    "meteor": ("21924f479c99eac2a0d82ff723297d900db630e74a113da729a811914b0b9631",
               ("unit-tests test-tools windows-selftest test-packages test-ddp-transport e2e-tests "
                "e2e-accounts type-coverage check-code-style check-syntax upstream-services").split())
}

def check(name, digest, expected_groups):
    data = (Path(__file__).resolve().parents[1] / "examples" / (name + ".yml")).read_text(encoding="utf-8")
    if hashlib.sha256(data.encode()).hexdigest() != digest:
        raise ValueError(f"{name} sample changed. Review before running.")
    parsed = yaml.load(data, Loader=yaml.BaseLoader)
    fields = parsed["on"]["workflow_dispatch"]["inputs"]
    assert len(fields) == len(expected_groups) <= 25
    assert all(v["type"]=="boolean" and v["default"]=="false" for v in fields.values())
    assert parsed["permissions"] == {}
    plan = parsed["jobs"]["plan"]["steps"][0]
    assert plan["shell"] == "python"
    assert plan["env"]["PICKS"] == '$' + '{{ toJSON(inputs) }}'
    script = compile(plan["run"], name + ".yml", "exec")
    count = 0
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "output"
        for flags in itertools.product((False, True), repeat=len(fields)):
            inputs = dict(zip(fields, flags))
            inputs.update({"debug":True, "not_a_target": True, "extra":"true"})
            want = []
            for chosen, group in zip(flags, expected_groups):
                if chosen:
                    for item in group.split():
                        if item not in want:
                            want.append(item)
            path.unlink(missing_ok=True)
            with patch.dict(os.environ, {"PICKS":json.dumps(inputs), "GITHUB_OUTPUT":str(path)}):
                try:
                    exec(script, {})
                except SystemExit as error:
                    assert not want and str(error) == "Select at least one target." and not path.exists()
                else:
                    assert want
                    outputs = dict(row.split("=", 1) for row in path.read_text().splitlines())
                    assert json.loads(outputs["targets"]) == want
                    assert outputs["csv"] == ",".join(want)
            count += 1
    print(name, count, "passed")
    return count

if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Run without -O so assertions are enabled.")
    print("Total", sum(check(k, *v) for k,v in CASES.items()))
