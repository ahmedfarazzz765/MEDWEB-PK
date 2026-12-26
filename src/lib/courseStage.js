// Publishing visibility (status) and delivery stage are independent.
export const COURSE_STAGES = ['Upcoming', 'In progress', 'Completed']

export function getCourseStage(course) {
  if (COURSE_STAGES.includes(course.courseStage)) return course.courseStage
  // Migration fallback for courses already published before the stage field
  // existed. The current IELTS campaign is upcoming; old courses are completed.
  return course.slug === 'ielts-preparation-course-2027' ? 'Upcoming' : 'Completed'
}

export function partitionHomepageCourses(rows = []) {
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
    spotlight: [...ordered.filter(c => getCourseStage(c) === 'In progress'), ...ordered.filter(c => getCourseStage(c) === 'Upcoming')],
    completed: ordered.filter(c => getCourseStage(c) === 'Completed'),
  }
}
