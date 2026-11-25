"""Read-only identities from distinct CURRENT positive consumed judgments."""
from collections import defaultdict
from app.discovery.genres import genre_keys

VERSION = 'current_positive_genres_v1'
POSITIVE_SQL = """SELECT s.content_id,s.decision_kind,
      array_agg(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL) genres
      FROM swipes s JOIN content c ON c.id=s.content_id
      LEFT JOIN content_genres cg ON cg.content_id=c.id LEFT JOIN genres g ON g.id=cg.genre_id
      WHERE s.user_id=:user AND s.decision_kind='watched_liked' AND c.type IN ('movie','tv','series')
      GROUP BY s.content_id,s.decision_kind"""

def identities(rows):
    known = set()
    by_genre = defaultdict(set)
    labels = {}
    for row in rows:
        if row['decision_kind'] != 'watched_liked':
            continue
        content = str(row['content_id'])
        for name in row['genres'] or []:
            for key in genre_keys(name):
                if not key:
                    continue
                known.add(content)
                by_genre[key].add(content)
                labels.setdefault(key, name)
    result = []
    for key, contents in sorted(by_genre.items(), key=lambda pair: (-len(pair[1]), pair[0])):
        if len(contents) >= 5 and len(contents) / len(known) >= .4:
            result.append({'genre': key, 'label': labels[key], 'count': len(contents),
                           'known_positive_total': len(known), 'content_ids': sorted(contents),
                           'criterion_version': VERSION, 'source': 'current_watched_liked'})
    return result[:3]

async def read_identities(db, user_id):
    from sqlalchemy import text
    rows = (await db.execute(text(POSITIVE_SQL), {'user': user_id})).mappings().all()
    return identities(rows)
