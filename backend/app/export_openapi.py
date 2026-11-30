"""Write the OpenAPI spec to a file without starting the server.

The frontend generates its TypeScript types from this file, and CI fails when
the committed spec no longer matches the code.

    python -m app.export_openapi ../openapi.json
"""

import json
import sys
from pathlib import Path

from app.main import app

if __name__ == "__main__":
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "openapi.json")
    target.write_text(json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n")
    print(f"Wrote {target}")
