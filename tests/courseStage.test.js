import test from 'node:test'
import assert from 'node:assert/strict'
import { getCourseStage, partitionHomepageCourses } from '../src/lib/courseStage.js'

test('existing IELTS is upcoming and previous courses are completed', () => {
  assert.equal(getCourseStage({slug:'ielts-preparation-course-2027'}), 'Upcoming')
  assert.equal(getCourseStage({slug:'amr'}), 'Completed')
})
test('admin can move IELTS to completed and keep new active courses pinned', () => {
  const result = partitionHomepageCourses([
    {id:'ielts',slug:'ielts-preparation-course-2027',courseStage:'Completed',status:'Active'},
    {id:'new',courseStage:'Upcoming',status:'Active'},
    {id:'live',courseStage:'In progress',status:'Active'},
    {id:'hidden',courseStage:'Upcoming',status:'Draft'},
    {id:'new',courseStage:'Upcoming',status:'Active'},
  ])
  assert.deepEqual(result.spotlight.map(c=>c.id), ['live','new'])
  assert.deepEqual(result.completed.map(c=>c.id), ['ielts'])
})
