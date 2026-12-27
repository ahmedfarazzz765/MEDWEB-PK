import test from 'node:test'
import assert from 'node:assert/strict'
import {getCourseStage,validCourseDates,partitionHomepageCourses} from '../src/lib/courseStage.js'
import {isCardIssued,isLetterIssued} from '../src/lib/ambassadorDocuments.js'
const course={id:'ielts',courseStartDate:'2027-01-04',courseEndDate:'2027-02-14',courseStageMode:'automatic',courseStage:'Upcoming'}
test('PKT date boundaries, inclusive last day and manual override',()=>{
 assert.equal(getCourseStage(course,Date.parse('2027-01-03T18:59:59Z')),'Upcoming')
 assert.equal(getCourseStage(course,Date.parse('2027-01-03T19:00:00Z')),'In progress')
 assert.equal(getCourseStage(course,Date.parse('2027-02-14T18:59:59Z')),'In progress')
 assert.equal(getCourseStage(course,Date.parse('2027-02-14T19:00:00Z')),'Completed')
 assert.equal(getCourseStage({...course,courseStageMode:'manual',courseStage:'Completed'},Date.parse('2027-01-01')),'Completed')
 assert.equal(validCourseDates('2027-02-30','2027-03-01'),false)
 assert.equal(validCourseDates('2027-03-01','2027-02-01'),false)
 assert.equal(partitionHomepageCourses([course],Date.parse('2027-02-15')).completed.length,1)
})
test('Card and letter grants are independent; revoked cards hidden; old issued card preserved',()=>{
 assert.equal(isCardIssued({cardIssued:false,cardImageUrl:'old'}),false)
 assert.equal(isLetterIssued({letterIssued:false}),false)
 assert.equal(isCardIssued({cardIssued:true,cardImageUrl:'card',letterIssued:false}),true)
 assert.equal(isLetterIssued({cardIssued:false,letterIssued:true}),true)
 assert.equal(isCardIssued({cardImageUrl:'legacy'}),true)
 assert.equal(isCardIssued({cardIssued:true}),false)
})
