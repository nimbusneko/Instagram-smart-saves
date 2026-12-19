"""Load exported CSVs into SQLite; print reproducible human-only metrics. No packages required."""
import csv, sqlite3, sys
from pathlib import Path

def load(db, table, path):
    expected = [r[1] for r in db.execute(f'PRAGMA table_info({table})')]
    with open(path, encoding='utf-8-sig', newline='') as f:
        reader=csv.DictReader(f)
        if reader.fieldnames != expected:
            raise ValueError(f'{table}: unexpected headers. Use lab exports.')
        sql=f'INSERT INTO {table} VALUES ({",".join("?" for _ in expected)})'
        for row in reader:
            db.execute(sql,[row[k] if row[k]!='' else ('' if k in ('notes','detail') else None) for k in expected])

def main():
    if len(sys.argv)!=3:
        print('Usage: python analyze.py trials.csv events.csv'); return 2
    db=sqlite3.connect(':memory:');db.execute('PRAGMA foreign_keys=ON')
    db.executescript(Path(__file__).with_name('analytics.sql').read_text())
    with db:
        load(db,'trials',sys.argv[1]);load(db,'events',sys.argv[2])
    print('Input counts by class:',db.execute('SELECT data_class,COUNT(*) FROM trials GROUP BY data_class').fetchall())
    for view in ('arm_metrics','paired_metrics','event_funnel','order_check','action_reconciliation'):
        cursor=db.execute(f'SELECT * FROM {view}')
        print('\n'+view);print(' | '.join(x[0] for x in cursor.description))
        rows=cursor.fetchall()
        for r in rows: print(' | '.join('—' if v is None else str(v) for v in r))
        if not rows: print('No rows (not a measured zero).')
    db.close();return 0
if __name__=='__main__': raise SystemExit(main())
