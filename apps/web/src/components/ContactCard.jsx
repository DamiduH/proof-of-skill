import { CONTACT } from '../lib/contact'
import { PRIVACY_TEXT } from '../lib/privacyText'
import Icon from './Icon'

/** How to write to us about personal data. The address and number are in lib/contact.js. */
export default function ContactCard({ lang }) {
  const x = PRIVACY_TEXT[lang]
  return (
    <section className="contact-card" aria-labelledby="contact-title">
      <h2 id="contact-title">{x.contact}</h2>
      <dl>
        <dt>{x.email}</dt>
        <dd>{CONTACT.example ? CONTACT.email : <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>}</dd>
        <dt>{x.phone}</dt>
        <dd className="num">{CONTACT.example ? CONTACT.phone : <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>{CONTACT.phone}</a>}</dd>
      </dl>
      {CONTACT.example && (
        <div className="banner warning">
          <Icon name="alert" size={20} />
          <div className="body small">{x.contactExample}</div>
        </div>
      )}
    </section>
  )
}
