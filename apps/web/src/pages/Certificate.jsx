import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { renderSVG } from 'uqr'
import { getCertificate } from '../lib/rpl'
import Icon from '../components/Icon'

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Colombo' })

// /check/:code: the certificate, and the page its QR code opens. Public, no sign-in, so it shows only
// what the certificate says. Always a sample: bluetick can't issue an NVQ.
// `preview` (dev-only /preview/certificate): { certificate }.
export default function Certificate({ preview = null }) {
  const params = useParams()
  const code = preview?.certificate.code || params.code || ''
  const [certificate, setCertificate] = useState(preview?.certificate)
  const [error, setError] = useState(null)
  const link = `${window.location.origin}/check/${code}`
  const qr = useMemo(() => renderSVG(link, { ecc: 'M', border: 2 }), [link])

  const load = () => getCertificate(code).then(setCertificate).catch(setError)
  useEffect(() => { if (!preview) load() }, [code]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error || !certificate) {
    const unknown = error?.code === 'certificate_not_found'
    return (
      <main className="wash rec-notice">
        <div className="page cascade">
          <div className="topnav"><img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} /></div>
          <div className="notice-body" role="status">
            <span className="icon-orb" aria-hidden="true">{error ? <Icon name="alert" size={28} /> : <span className="spinner" />}</span>
            <h1 className="rec-title">{unknown ? 'No certificate has this code' : error ? 'We couldn’t check this code' : 'Checking the certificate…'}</h1>
            <p className="page-lead">{unknown ? 'Check the code on the certificate and scan it again.' : error ? error.message : 'This can take a minute if the server was asleep.'}</p>
          </div>
          {error && !unknown && <div className="sticky-cta"><button type="button" className="btn dark block cta" onClick={() => { setError(null); load() }}>Try again</button></div>}
        </div>
      </main>
    )
  }

  return (
    <main className="wash letter-page">
      <div className="page">
        <div className="no-print">
          <div className="topnav"><img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} /></div>
          <div className="banner success" style={{ marginTop: 'var(--space-6)' }}>
            <Icon name="check" size={20} />
            <div className="body"><strong>This code matches a bluetick record</strong><span className="small">It is a sample from a simulation, not an NVQ certificate from TVEC.</span></div>
          </div>
        </div>
        <article className="letter cert">
          <span className="cert-sample" aria-hidden="true">SAMPLE</span>
          <div className="spread">
            <img className="brand-logo" src="/logo.png" alt="bluetick" width={100} height={22} />
            <span className="pill pill-neutral no-dot">Sample</span>
          </div>
          <div>
            <p className="muted">This sample certificate shows that</p>
            <h1>{certificate.fullName}</h1>
            <p className="muted">was marked competent by two assessors in every unit of</p>
            <h2>{certificate.trade}, NVQ Level {certificate.level}</h2>
          </div>
          <ul className="lines compact small">{certificate.units.map((u) => <li key={u}>{u}</li>)}</ul>
          <div className="cert-foot">
            <dl>
              <dt>Date</dt><dd>{day(certificate.issuedAt)}</dd>
              <dt>Code</dt><dd className="num">{code.match(/.{1,4}/g).join('-')}</dd>
            </dl>
            <span className="cert-qr" role="img" aria-label="QR code that opens this page" dangerouslySetInnerHTML={{ __html: qr }} />
          </div>
          <p className="xsmall muted">Made by bluetick to show how a digital certificate could work. Not issued by TVEC and not proof of a qualification.</p>
        </article>
        <div className="sticky-cta no-print">
          <button type="button" className="btn dark block cta" onClick={() => window.print()}><Icon name="download" size={20} />Print or save as PDF</button>
        </div>
      </div>
    </main>
  )
}
