"""Shared genre concepts. Identity is separate from matching expansion and UI label."""
import json
from pathlib import Path
CONCEPTS=json.loads((Path(__file__).resolve().parents[1]/'config/genres.json').read_text(encoding='utf-8'))['genres']
def folded(value):return ' '.join(value.strip().casefold().split())
LOOKUP={folded(alias):entry for entry in CONCEPTS for alias in [entry['id'],*entry['aliases']]}
GROUPS=[set(e['aliases']) for e in CONCEPTS if len(e['keys'])==1]
def genre_id(value):return LOOKUP.get(folded(value),{}).get('id',folded(value))
def genre_keys(value):
 entry=LOOKUP.get(folded(value))
 return set(entry['keys']) if entry else {folded(value)}
def genre_label(value):return LOOKUP.get(folded(value),{}).get('label_it',value)
def unique_genres(values):
 seen=set();result=[]
 for value in values:
  key=genre_id(value)
  if key not in seen:result.append(value);seen.add(key)
 return result
def matching_name(value,known):
 exact=next((name for name in known if folded(name)==folded(value)),None)
 return exact or next((name for name in known if genre_id(value)==genre_id(name)),None)
def genre_options(rows):
 options={}
 for row in rows:
  name=row['name'];key=genre_id(name)
  entry=options.setdefault(key,{'key':key,'label':genre_label(name),'aliases':[],'categories':[]})
  entry['aliases'].append(name)
  for kind in row['types']:
   category='tv' if kind in ('series','tv') else kind
   if category not in entry['categories']:entry['categories'].append(category)
 return sorted(options.values(),key=lambda x:x['label'].casefold())

def equivalent_preferences(a,b):
 left=a.model_dump(mode='json');right=b.model_dump(mode='json')
 for field in ['favorite_genres','avoid_genres','blocked_genres']:
  left[field]=sorted({genre_id(g) for g in left[field]});right[field]=sorted({genre_id(g) for g in right[field]})
 return left==right
