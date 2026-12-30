"""Write manifest.json for artifacts you have already copied into the artifact folder.

python -m app.ml_benchmark.register --model model.joblib --preprocessor preprocessor.joblib --version v1
"""
import argparse
import json
from importlib import metadata

from . import artifacts, config

def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model", required=True)
    p.add_argument("--preprocessor")
    p.add_argument("--calibrator")
    p.add_argument("--format", default="joblib", choices=artifacts.FORMATS)
    p.add_argument("--version", required=True)
    a = p.parse_args(argv)
    root = config.artifact_dir()
    entry = lambda name: {"file": name, "sha256": artifacts.sha256(root / name)} if name else None
    versions = {}
    for package in ("scikit-learn", "xgboost", "numpy"):
        try:
            versions[package] = metadata.version(package)
        except metadata.PackageNotFoundError:
            pass
    manifest = {"model_version": a.version, "model": {**entry(a.model), "format": a.format},
                "preprocessor": entry(a.preprocessor), "calibrator": entry(a.calibrator),
                "column_map": {}, "library_versions": versions}
    (root / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {root / 'manifest.json'}. Set library_versions to the training environment if it differs.")

if __name__ == "__main__":
    main()
