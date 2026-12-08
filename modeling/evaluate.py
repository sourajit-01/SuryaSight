"""Print aggregate metrics to the authorised local terminal only."""
import argparse
import json
from pathlib import Path

from .fixture import FIXTURE
from .model import evaluate, load_rows

HERE = Path(__file__).parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path)
    parser.add_argument("--mapping", type=Path)
    parser.add_argument("--target-kind", choices=["measured", "proxy"])
    parser.add_argument("--cutoff", metavar="YYYY-MM", help="Also evaluate later months in unseen households.")
    args = parser.parse_args()
    if args.csv:
        if not args.mapping or not args.target_kind:
            parser.error("--csv requires --mapping plus an explicit --target-kind.")
        for path in (args.csv, args.mapping):
            if path.resolve().is_relative_to(HERE.parent.resolve()):
                parser.error("Keep authorised inputs and mappings outside this repository.")
        mode = "authorised-local-only"
    else:
        if args.mapping or args.target_kind:
            parser.error("Use --mapping and --target-kind only with --csv.")
        args.csv = FIXTURE
        args.mapping = HERE / "fixtures" / "mapping.synthetic.json"
        args.target_kind = "synthetic"
        mode = "synthetic-demo"
    try:
        metrics = evaluate(load_rows(args.csv, args.mapping), args.cutoff)
    except (ValueError, OSError) as err:
        parser.exit(2, f"Evaluation could not run: {err if mode == 'synthetic-demo' else 'Check the authorised dataset and mapping against the documented input contract.'}\n")
    print(json.dumps({"data_mode": mode, "target_kind": args.target_kind, **metrics}, indent=2))


if __name__ == "__main__":
    main()
