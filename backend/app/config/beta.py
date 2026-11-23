"""One category manifest for both components; never changes historical data."""
import json
from pathlib import Path
from fastapi import HTTPException

MANIFEST = json.loads(Path(__file__).with_name('beta-categories.json').read_text(encoding='utf-8'))
ACTIVE_CATEGORIES = tuple(entry['key'] for entry in MANIFEST if entry['enabled'])
ACTIVE_STORAGE_TYPES = tuple(value for entry in MANIFEST if entry['enabled'] for value in entry['storage_types'])


def canonical_category(value: str) -> str:
    return next((entry['key'] for entry in MANIFEST if entry['enabled'] and value in entry['storage_types']), value)


def storage_types(value: str) -> tuple[str, ...]:
    return next((tuple(entry['storage_types']) for entry in MANIFEST if entry['key'] == canonical_category(value)), ())


def require_beta_category(category: str | None) -> None:
    if category is not None and canonical_category(category) not in ACTIVE_CATEGORIES:
        raise HTTPException(status_code=409, detail={'code': 'category_not_available', 'message': 'Categoria non disponibile nella beta. Scegli Film o Serie TV.'})
