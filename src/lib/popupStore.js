// Tiny shared store — no library — so the site's modal popups can know
// whether one of the others is currently on screen without reaching into
// each other's internals (and without DOM sniffing, which broke the
// moment some other element happened to share a style value with a
// popup's pin badge). CoursePopup.jsx waits on the webinar flag;
// AmbassadorPopup.jsx waits on both, so at most one of these ever shows
// at once.
let webinarPopupOpen = false
let coursePopupOpen = false
const webinarListeners = new Set()
const courseListeners = new Set()

export function setWebinarPopupOpen(open) {
  webinarPopupOpen = open
  webinarListeners.forEach(fn => fn(webinarPopupOpen))
}

export function getWebinarPopupOpen() {
  return webinarPopupOpen
}

// Returns an unsubscribe function.
export function subscribeWebinarPopupOpen(fn) {
  webinarListeners.add(fn)
  return () => webinarListeners.delete(fn)
}

export function setCoursePopupOpen(open) {
  coursePopupOpen = open
  courseListeners.forEach(fn => fn(coursePopupOpen))
}

export function getCoursePopupOpen() {
  return coursePopupOpen
}

export function subscribeCoursePopupOpen(fn) {
  courseListeners.add(fn)
  return () => courseListeners.delete(fn)
}
