import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import Icon from './Icon.jsx';

/**
 * How many counter tills this venue's plan includes. The venue refuses to set
 * up a till beyond it; lowering it signs no till out, it only stops new ones.
 */
export default function TillLicencePanel({ venueId }) {
  const [data, setData] = useState(null);
  const [tills, setTills] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await api(`/venues/${venueId}/pos-licence`);
      setData(next);
      if (next.tills != null) setTills(String(next.tills));
      setError('');
    } catch (requestError) { setError(requestError.message); }
  }, [venueId]);
  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    const n = Number(tills);
    if (!Number.isInteger(n) || n < 0 || n > 50) { setError('Enter a whole number of tills from 0 to 50.'); return; }
    setBusy(true);
    try {
      const next = await api(`/venues/${venueId}/pos-licence`, { method: 'PUT', body: { tills: n } });
      setData(next);
      setNotice(`This venue can now set up ${next.tills} till${next.tills === 1 ? '' : 's'}.`);
      setError('');
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="content-card tablet-panel">
      <div className="content-card__header">
        <div><span className="eyebrow">Counter POS</span><h2>Tills on the plan</h2><p>Each till is tied to the computer it was set up on. A venue cannot set up more tills than this.</p></div>
      </div>
      {notice && <div className="form-alert form-alert--success contract-notice" role="status"><Icon name="check" size={18} />{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="x" size={16} /></button></div>}
      {error && <div className="form-alert form-alert--error contract-notice" role="alert"><Icon name="alert" size={18} />{error}</div>}
      {data?.available === false && <div className="empty-inline">This venue runs a release from before tills were counted. Deploy the latest release first.</div>}
      {data && data.available !== false && (
        <form className="till-licence" onSubmit={save}>
          <label>Tills
            <input type="number" min="0" max="50" step="1" value={tills} onChange={(e) => setTills(e.target.value)} />
          </label>
          <span className="till-licence__use">{data.in_use} set up now</span>
          <button className="button button--primary" type="submit" disabled={busy || String(data.tills) === tills}>Save</button>
        </form>
      )}
    </section>
  );
}
