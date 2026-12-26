"""Nur in der Wegwerf-Datenbank aus README mit odoo shell starten.
Der gesamte Probelauf bleibt in einer Transaktion und endet mit Rollback.
"""
import json
import sys
import time
from pathlib import Path

def run(env, klein=False):
    from odoo import release
    from odoo import Command
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from gegenprobe import files, stage, approvals, cases, compare, Item, SQL, total, CUTOFF
    cr=env.cr
    if cr.dbname!='abgleich18' or release.version_info[:2]!=(18,0):
        raise RuntimeError('Nur für die lokale Wegwerfinstanz mit Odoo 18')
    cr.execute("SELECT test_kopie FROM gp_erlaubnis")
    if cr.fetchall()!=[(True,)] or env['account.move'].search_count([]):
        raise RuntimeError('Leere Testbuchhaltung erforderlich')
    if env['ir.model.data'].search_count([('module','=','gegenprobe')]):
        raise RuntimeError('Namensraum belegt')
    start=time.monotonic()
    def step(name):
        print('GP+ %6.1f s'%(time.monotonic()-start),name,flush=True)
    env=env(context=dict(env.context,mail_create_nosubscribe=True,tracking_disable=True,
                         mail_notrack=True,mail_create_nolog=True))
    company=env.company
    currency=env.ref('base.EUR')
    currency.active=True
    company.currency_id=currency
    raw=files()
    customers,products,mapping,items=stage(raw,approvals())
    if klein:
        items=items[:48]
        customers={r.partner:customers[r.partner] for r in items}
        products=dict(list(products.items())[:12])
    xml=env['ir.model.data']
    def bind(links):
        xml._update_xmlids([{'xml_id':'gegenprobe.'+k,'record':r,'noupdate':True}
                             for k,r in links])
    def create(model,values,batch=250):
        ids={}
        for pos in range(0,len(values),batch):
            block=values[pos:pos+batch]
            records=env[model].create([v for _,v in block])
            if len(records)!=len(block): raise ValueError(model)
            bind([(k,r) for (k,v),r in zip(block,records)])
            ids.update({k:r.id for (k,v),r in zip(block,records)})
        env.flush_all()
        step(model+' '+str(len(ids)))
        return ids
    pids=create('res.partner',[(k,dict(name=name,city=city,is_company=True))
                               for k,(name,city) in customers.items()])
    create('product.template',[('gp_'+k,dict(name=label,default_code=k,
                               uom_id=env.ref('uom.product_uom_unit').id))
                               for k,(label,unit) in products.items()])
    # Explicitly test fields in the saved master records, independently of creation order.
    cr.execute("""
        SELECT m.name,p.name,p.city FROM ir_model_data m JOIN res_partner p ON p.id=m.res_id
        WHERE m.module='gegenprobe' AND m.model='res.partner'""")
    assert sorted(cr.fetchall())==sorted((k,*v) for k,v in customers.items())
    cr.execute("""
        SELECT m.name,t.name->>'en_US',p.default_code,t.uom_id
        FROM ir_model_data m JOIN product_template t ON t.id=m.res_id
        JOIN product_product p ON p.product_tmpl_id=t.id
        WHERE m.module='gegenprobe' AND m.model='product.template'""")
    assert sorted(cr.fetchall())==sorted(('gp_'+k,v[0],k,env.ref('uom.product_uom_unit').id) for k,v in products.items())
    ar=env['account.account'].search([('account_type','=','asset_receivable'),('reconcile','=',True)],limit=1,order='id')
    offset=env['account.account'].search([('account_type','=','equity')],limit=1,order='id')
    j=env['account.journal'].search([('code','=','MISC'),('company_id','=',company.id)],limit=1)
    if not(ar and offset and j): raise RuntimeError('Nur mit generischem Testkontenplan')
    # Test-only opening balances. No revenue, tax, emails, payment or invoice generation.
    for pos in range(0,len(items),150):
        group=items[pos:pos+150]
        lines=[Command.create(dict(name=i.extern,account_id=ar.id,partner_id=pids[i.partner],
                    balance=i.cent/100.0,date_maturity=i.faellig,currency_id=currency.id,
                    amount_currency=i.cent/100.0)) for i in group]
        contra=-sum(i.cent for i in group)/100.0
        lines.append(Command.create(dict(name='DEMO Gegenkonto',account_id=offset.id,
                            balance=contra,amount_currency=contra,currency_id=currency.id)))
        move=env['account.move'].create(dict(move_type='entry',date=CUTOFF,journal_id=j.id,
                    ref='GP-%05d'%pos,line_ids=lines))
        move.action_post()
        bind([(line.name,line) for line in move.line_ids if line.account_id==ar])
        env.flush_all()
        if pos%1200==0: step('Posten '+str(pos+len(group)))
    # Scope is the entire fresh company receivables ledger, not the list of expected IDs.
    cr.execute("""
      SELECT m.name,p.name,l.date_maturity::text,u.name,(l.amount_residual_currency*100)::bigint,
             (l.amount_residual*100)::bigint,l.reconciled,l.parent_state,l.company_id,
             l.amount_residual*100=trunc(l.amount_residual*100)
             AND l.amount_residual_currency*100=trunc(l.amount_residual_currency*100)
      FROM account_move_line l
      JOIN account_account a ON a.id=l.account_id
      LEFT JOIN res_currency u ON u.id=l.currency_id
      LEFT JOIN ir_model_data m ON m.res_id=l.id AND m.model='account.move.line' AND m.module='gegenprobe'
      LEFT JOIN ir_model_data p ON p.res_id=l.partner_id AND p.model='res.partner' AND p.module='gegenprobe'
      WHERE l.company_id=%s AND a.account_type='asset_receivable' ORDER BY l.id
    """,[company.id])
    actual=[]
    for row in cr.fetchall():
        key,who,deadline,ccy,amount,base_cent,matched,state,org,exact=row
        assert key and who and deadline and ccy=='EUR' and org==company.id
        assert exact and not matched and state=='posted' and amount==base_cent and amount!=0, row
        actual.append(Item(*row[:5]))
    assert sorted(items)==sorted(actual)
    assert total(items)==total(actual)
    cr.execute("SELECT COUNT(*),SUM(balance),COUNT(DISTINCT move_id) FROM account_move_line WHERE company_id=%s",[company.id])
    journal_rows,delta,moves=cr.fetchone()
    assert delta==0 and journal_rows==len(items)+moves
    cr.execute("SHOW server_version")
    pg=cr.fetchone()[0].split()[0]
    step('Rückleseprobe')
    def populate(name,rows):
        cr.execute('CREATE TEMPORARY TABLE '+name+' (extern text NOT NULL,partner text,faellig text,waehrung text,cent bigint) ON COMMIT DROP')
        for i in range(0,len(rows),500):
            b=rows[i:i+500]
            cr.execute('INSERT INTO '+name+' VALUES '+','.join(['(%s,%s,%s,%s,%s)']*len(b)),[x for r in b for x in r])
    populate('soll',items)
    def backtest(rows):
        populate('ist',rows)
        cr.execute(SQL)
        errors=cr.fetchall()
        cr.execute('DROP TABLE ist')
        assert errors==compare(items,rows)
        return errors
    assert backtest(actual)==[]
    # Faults are injected only into the returned test extract, never into Odoo.
    by_id={r.extern:r for r in actual}
    reasons={}
    for name,rows in cases([by_id[i.extern] for i in items]):
        diffs=backtest(rows)
        assert len(diffs)==(0 if name=='sauber' else 2)
        reasons[name]=[d[3] for d in diffs]
    result=dict(odoo=release.version,postgresql=pg,kunden=len(customers),artikel=len(products),
                posten=len(items),belege=len({x.extern.rsplit('_',1)[0] for x in items}),
                summen=total(actual),sammelbuchungen=moves,journalzeilen=journal_rows,
                journal_differenz_cent=int(delta*100),abweichungen=0,rueckexport_tests=reasons)
    print('GP: '+json.dumps(result,ensure_ascii=False),flush=True)
    return result

def test_database(env,klein=False):
    try:
        return run(env,klein)
    finally:
        env.cr.rollback()
