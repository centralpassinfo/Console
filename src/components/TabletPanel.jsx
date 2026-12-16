import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDateTime, formatFileSize } from '../format.js';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';

// Over-the-air screen updates for a venue's apps: the staff tablet (uploaded
// with staff-dashboard's publish:bundle) and the Windows counter POS (uploaded
// with counter-pos's `npm run bundle -- --upload`). Each upload stays inactive
// until it is approved here, per app; approving an older one rolls back.
const APPS = {
  'au.com.caffeprimofirle.staff': { name: 'Staff tablet', devices: 'tablets', device: 'tablet', upload: 'npm run publish:bundle' },
  'au.com.centralpass.pos': { name: 'Counter POS (Windows)', devices: 'counter tills', device: 'counter till', upload: 'npm run bundle -- --upload' },
};
const appOf = (appId) => APPS[appId] || { name: appId, devices: 'devices', device: 'device', upload: null };

export default function TabletPanel({ venueId, venueName }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api(`/venues/${venueId}/tablet`));
      setError('');
    } catch (requestError) { setError(requestError.message); }
  }, [venueId]);

  useEffect(() => { load(); }, [load]);

  const bundles = data?.bundles || [];
  // One group per app, known apps first; each app and channel has its own live build.
  const appIds = [...new Set([...Object.keys(APPS).filter((id) => bundles.some((b) => b.appId === id)), ...bundles.map((b) => b.appId)])];
  const liveFor = (bundle) => bundles.find((b) => b.live && b.appId === bundle.appId && b.channel === bundle.channel);

  async function approve() {
    setBusy(true);
    try {
      await api(`/venues/${venueId}/tablet/approve`, { method: 'POST', body: { bundleId: confirm.bundle.id, checksum: confirm.bundle.checksum } });
      const app = appOf(confirm.bundle.appId);
      setNotice(`${app.name} ${confirm.bundle.version} approved. The ${app.devices} download it next time they check for updates and switch to it on the following restart.`);
      setConfirm(null);
      await load();
    } catch (requestError) {
      setConfirm((current) => ({ ...current, error: requestError.message }));
    } finally { setBusy(false); }
  }

  const confirmApp = confirm ? appOf(confirm.bundle.appId) : null;
  const confirmLive = confirm ? liveFor(confirm.bundle) : null;

  return (
    <section className="content-card tablet-panel">
      <div className="content-card__header">
        <div><span className="eyebrow">Venue apps</span><h2>App updates</h2><p>Staff tablet and counter POS builds wait here until you approve one. Approving an older build rolls that app back.</p></div>
        <button className="button button--secondary" type="button" onClick={load}><Icon name="refresh" size={16} />Refresh</button>
      </div>
      {notice && <div className="form-alert form-alert--success contract-notice" role="status"><Icon name="check" size={18} />{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="x" size={16} /></button></div>}
      {error && <div className="form-alert form-alert--error contract-notice" role="alert"><Icon name="alert" size={18} />{error}</div>}
      {data && !data.available && <div className="empty-inline">{data.reason}</div>}
      {data?.available && !data.release && <div className="contract-alert contract-alert--warning"><Icon name="info" /><div><strong>Deploy a release from Console first.</strong><p>This venue’s backend was not deployed by Console, so it cannot match an app approval to a release. The apps it runs now keep working.</p></div></div>}
      {data?.available && (
        <div className="contract-list">
          {appIds.length ? appIds.map((appId) => {
            const app = appOf(appId);
            return (
              <div key={appId} className="tablet-app">
                <h3 className="tablet-app__title">{app.name}<span>{appId}</span></h3>
                {bundles.filter((b) => b.appId === appId).map((bundle) => {
                  const live = liveFor(bundle);
                  return (
                    <article className="tablet-bundle" key={bundle.id}>
                      <div>
                        <div className="contract-record__title"><div><h3>{bundle.version}</h3><span>{bundle.channel} · {formatFileSize(bundle.sizeBytes)} · uploaded {formatDateTime(bundle.uploadedAt)}</span></div>{bundle.live ? <span className="billing-badge billing-badge--paid">Live on {app.devices}</span> : <span className="billing-badge billing-badge--none">Not approved</span>}</div>
                        <p className="tablet-bundle__meta">Checksum <code title={bundle.checksum}>{bundle.checksum.slice(0, 16)}…</code>{bundle.minVersionCode ? ` · needs app build ${bundle.minVersionCode} or later` : ''}{bundle.notes ? ` · ${bundle.notes}` : ''}</p>
                      </div>
                      {!bundle.live && <div className="contract-record__actions"><button className="button button--primary" type="button" disabled={!data.release} onClick={() => setConfirm({ bundle })}><Icon name="check" size={15} />{live && new Date(bundle.uploadedAt) < new Date(live.uploadedAt) ? 'Roll back to this' : 'Approve'}</button></div>}
                    </article>
                  );
                })}
              </div>
            );
          }) : <div className="empty-inline contract-empty">No app builds have been uploaded to this venue. Upload one with <code>{APPS['au.com.caffeprimofirle.staff'].upload}</code> (staff tablet) or <code>{APPS['au.com.centralpass.pos'].upload}</code> (counter POS).</div>}
        </div>
      )}
      {confirm && (
        <Modal title={`Approve ${confirmApp.name} ${confirm.bundle.version}`} confirmLabel={`Approve for ${confirmApp.devices}`} busy={busy} onClose={() => setConfirm(null)} onConfirm={approve}>
          <p>Every {venueName} {confirmApp.device} on the <strong>{confirm.bundle.channel}</strong> channel downloads <strong>{confirm.bundle.version}</strong> the next time it checks for updates{confirmLive ? `, replacing ${confirmLive.version}` : ''}. The approval is tied to checksum <code>{confirm.bundle.checksum.slice(0, 12)}…</code> and to the backend release running now.</p>
          {confirm.error && <div className="form-alert form-alert--error"><Icon name="alert" size={18} />{confirm.error}</div>}
        </Modal>
      )}
    </section>
  );
}
