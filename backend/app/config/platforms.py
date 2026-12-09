"""Presentation metadata only: never merges UUIDs, offers, or filtering rules."""
import json
from pathlib import Path
FEATURED=json.loads(Path(__file__).with_name('featured-platforms.json').read_text(encoding='utf-8'))

def platform_metadata(row,region):
    item=next((p for p in FEATURED if row['tmdb_id'] in p['catalog_ids']),None)
    return {'id':str(row['id']),'name':row['name'],'tmdb_id':row['tmdb_id'],
        'catalog_id':row['tmdb_id'],'display_name':item['label'] if item else row['name'],'logo_url':row.get('logo_url'),
        'featured_key':item['key'] if item else None,'aliases':item['aliases'] if item else [],
        'region':region,'verified_offer_count':row.get('verified_offer_count',0),
        'verified_modes':row.get('verified_modes') or []}
