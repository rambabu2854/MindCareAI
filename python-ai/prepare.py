"""Local, extractive TF-IDF note retrieval. No generated medical claims."""
import json
import math
import re
import sys
from collections import Counter

STOP = set('the a an and or to of in is was were for with on at it this that patient'.split())

def tokens(text):
    return [t for t in re.findall(r'\b\w+\b', text.lower()) if len(t) > 1 and t not in STOP]

def prepare(payload):
    if payload.get('consent') is not True:
        return {'status': 'consent_required', 'excerpts': []}
    documents = payload.get('visits', [])
    if not isinstance(documents, list) or len(documents) > 1000:
        raise ValueError('Expected at most 1000 visits')
    docs = [v for v in documents if isinstance(v, dict) and isinstance(v.get('notes'), str) and v['notes'].strip()]
    counts = [Counter(tokens(v['notes'][:12000])) for v in docs]
    df = Counter(t for c in counts for t in c)
    def vector(count):
        return {t: (1 + math.log(n)) * (1 + math.log((1 + len(docs)) / (1 + df[t]))) for t, n in count.items()}
    query = vector(Counter(tokens(str(payload.get('query', ''))[:2000])))
    qnorm = math.sqrt(sum(x*x for x in query.values()))
    ranked = []
    for v, count in zip(docs, counts):
        vec = vector(count)
        norm = math.sqrt(sum(x*x for x in vec.values()))
        score = sum(val * query.get(t, 0) for t, val in vec.items()) / (norm*qnorm) if norm*qnorm else 0
        if score <= 0:
            continue
        ranked.append({'visitId': str(v.get('id', '')), 'date': str(v.get('date', '')), 'text': v['notes'][:12000], 'relevance': round(score, 6)})
    ranked.sort(key=lambda v: (v['relevance'], v['date'], v['visitId']), reverse=True)
    return {'status': 'ready', 'model': 'tfidf-note-retrieval-1', 'python': sys.version.split()[0],
            'method': 'Local TF-IDF cosine similarity to recorded visit or patient symptoms; recency breaks ties. Excerpts are original notes, not generated advice or clinical priority.',
            'notesReviewed': len(docs), 'excerpts': ranked[:5]}

if __name__ == '__main__':
    try:
        raw = sys.stdin.buffer.read(2_000_001)
        if len(raw) > 2_000_000:
            raise ValueError('Input too large')
        print(json.dumps(prepare(json.loads(raw)), ensure_ascii=True))
    except Exception:
        print(json.dumps({'error': 'Note preparation failed; review source input.'}))
        sys.exit(1)
