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
