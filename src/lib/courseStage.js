// Publishing visibility (status) and delivery stage are independent.
export const COURSE_STAGES = ['Upcoming', 'In progress', 'Completed']

export function validCourseDates(start, end) {
  const valid = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false
    const date = new Date(value + 'T00:00:00Z')
    return Number.isFinite(+date) && date.toISOString().slice(0,10) === value
  }
  return valid(start) && valid(end) && start <= end
}
export function getCourseStage(course, now = Date.now()) {
  if (course.courseStageMode !== 'manual' && validCourseDates(course.courseStartDate, course.courseEndDate)) {
    const today = new Date(Number(now) + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
    if (today < course.courseStartDate) return 'Upcoming'
    if (today > course.courseEndDate) return 'Completed'
    return 'In progress'
  }
  if (COURSE_STAGES.includes(course.courseStage)) return course.courseStage
  // Migration fallback for courses already published before the stage field
  // existed. The current IELTS campaign is upcoming; old courses are completed.
  return course.slug === 'ielts-preparation-course-2027' ? 'Upcoming' : 'Completed'
}

export function partitionHomepageCourses(rows = [], now = Date.now()) {
  const seen = new Set()
  const eligible = rows.filter(course => {
    if (!course || (course.status && course.status !== 'Active')) return false
    const key = course.slug || course.id
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
  const ordered = [...eligible.filter(c => c.featured === true), ...eligible.filter(c => c.featured !== true)]
  // In-progress and upcoming courses stay fixed; completed items alone move.
  return {
    spotlight: [...ordered.filter(c => getCourseStage(c, now) === 'In progress'), ...ordered.filter(c => getCourseStage(c, now) === 'Upcoming')],
    completed: ordered.filter(c => getCourseStage(c, now) === 'Completed'),
  }
}

