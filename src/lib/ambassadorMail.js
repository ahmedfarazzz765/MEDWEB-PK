export const WELCOME_SUBJECT = 'Welcome to MEDWEB | Team & Ambassador Programme 2027'
export const WELCOME_BODY = `<h2>Welcome to the MEDWEB Community</h2>
<p>Dear Team Member,</p>
<p>Congratulations on your appointment to the MEDWEB Team and Ambassador Programme 2027. We are delighted to welcome you and look forward to working together throughout this journey.</p>
<p>I am Aymen Raja, Senior Executive Officer (SEO) at MEDWEB, and I will be your primary point of contact for team coordination, guidance and progress throughout the programme.</p>
<h3>1. Website and profile updates</h3>
<p>Your profile and initial designation have been approved. Please visit our <a href="https://medwebpk.com">official website</a> to review your profile and assigned role.</p>
<h3>2. Communication and support</h3>
<p>If you have questions or encounter difficulties regarding your responsibilities, please contact me. Further instructions and guidelines will be shared periodically.</p>
<h3>3. Training and development</h3>
<p>Regular training and guidance will help you develop the skills required for your role. Your participation, performance, commitment and progress will be evaluated during the initial two-month period.</p>
<h3>4. Initial designations and final appointments</h3>
<p>Current designations are provisional for the first two months. Following a review of performance, professional skills, engagement and suitability, your final designation for 2027 will be confirmed. Official Ambassador/Team Cards and Appointment Letters will then be issued by the administration according to your finalized position.</p>
<h3>5. Upcoming initiative: IELTS Preparation Course</h3>
<p>Our first major team initiative will focus on the newly launched IELTS Preparation Course. Detailed responsibilities and instructions will be shared shortly.</p>
<p>We expect every team member to remain active, responsible and committed. This is an opportunity to learn, develop professionally, demonstrate leadership and contribute meaningfully to our community.</p>
<p><strong>Let us make 2027 a productive year of learning, leadership and collective growth.</strong></p>
<p>Best regards,<br><strong>Aymen Raja</strong><br>Senior Executive Officer (SEO)<br>MEDWEB – Connecting Medical Minds</p>`
export const WELCOME_CAMPAIGN = 'welcome-2027-v1'

// Reusable draft presets for the Custom email composer, loaded into the
// Subject/Body fields the same way WELCOME_SUBJECT/WELCOME_BODY are — the
// admin can still edit before sending. Unlike the Welcome email these are
// NOT tied to a fixed campaign id (see AmbassadorMailComposer's loadXxx()),
// so they can be reused for a fresh batch of people at any time without
// tripping the one-time anti-duplicate protection that only makes sense
// for the single 2027 welcome send.
export const REJECTION_SUBJECT = 'Update on Your MEDWEB Ambassador Programme 2027 Application'
export const REJECTION_BODY = `<p>Dear Applicant,</p>
<p>Thank you for applying to the MEDWEB Ambassador Programme 2027 and for your interest in representing MEDWEB on your campus.</p>
<p>This year's applicant pool was highly competitive, and after careful review by our team, we are unable to offer you a position in the current cycle.</p>
<p>This decision reflects the limited number of available roles and not the quality of your application. We encourage you to stay connected with MEDWEB through our website and official social channels, and to apply again in a future cycle.</p>
<p>We appreciate the time you invested in applying and wish you continued success in your academic and professional journey.</p>
<p>Best regards,<br><strong>Aymen Raja</strong><br>Senior Executive Officer (SEO)<br>MEDWEB – Connecting Medical Minds</p>`

export const REMINDER_SUBJECT = 'Action Required: Complete Your MEDWEB Ambassador Profile'
export const REMINDER_BODY = `<p>Dear Ambassador,</p>
<p>Congratulations again on your appointment to the MEDWEB Ambassador Programme 2027. Our records show that your profile or supporting documents are still incomplete.</p>
<h3>What's pending</h3>
<p>Please log in to your <a href="https://medwebpk.com/ambassador/login">Ambassador Dashboard</a> and complete your profile — photo, university/department details and any outstanding documents.</p>
<p>A completed profile is required before we can issue your official Ambassador Card and Appointment Letter.</p>
<p>If you are facing any difficulty completing this, please reply to this email or reach out to us directly.</p>
<p>Best regards,<br><strong>Aymen Raja</strong><br>Senior Executive Officer (SEO)<br>MEDWEB – Connecting Medical Minds</p>`

export const CERTIFICATE_SUBJECT = 'Your MEDWEB Ambassador Certificate / Appointment Letter is Ready'
export const CERTIFICATE_BODY = `<p>Dear Ambassador,</p>
<p>Good news — your official MEDWEB Ambassador Appointment Letter is now ready.</p>
<p>Please log in to your <a href="https://medwebpk.com/ambassador/login">Ambassador Dashboard</a> to view and download it from your profile.</p>
<p>Feel free to share it on LinkedIn and tag MEDWEB-PK — we'd love to celebrate your appointment with you.</p>
<p>Thank you for your continued contribution to the MEDWEB community.</p>
<p>Best regards,<br><strong>Aymen Raja</strong><br>Senior Executive Officer (SEO)<br>MEDWEB – Connecting Medical Minds</p>`

export const normalizeAddress = value => String(value || '').trim().toLowerCase()
export const validAddress = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeAddress(value))

export function uniqueRecipients(rows) {
  const seen = new Set()
  return rows.filter(row => {
    const email = normalizeAddress(row.email)
    if (!validAddress(email) || seen.has(email)) return false
    seen.add(email)
    return true
  })
}
export function approvedMailProfiles(rows) {
  return rows.filter(row => row.status === 'Active')
}
