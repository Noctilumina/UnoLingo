/**
 * Which course the user is learning: Nederlands (words and grammar), Topografie, Cultuur or
 * Geschiedenis. Chosen in
 * the header of the home screen; each course has its own home, practice and reference tab.
 * For Topografie also the area (Nederland, Europa, …). Remembered on this device.
 */
export type CourseId = 'nl' | 'topo' | 'cultuur' | 'geschiedenis'

const read = (key: string, fallback: string) => {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

export const course = $state({
  id: (['topo', 'cultuur', 'geschiedenis'].includes(read('unolingo.course', 'nl')) ? read('unolingo.course', 'nl') : 'nl') as CourseId,
  area: read('unolingo.area', 'nl'),
})

export function setCourse(id: CourseId) {
  course.id = id
  try {
    localStorage.setItem('unolingo.course', id)
  } catch {
    /* private mode: only for this visit */
  }
}

export function setArea(area: string) {
  course.area = area
  try {
    localStorage.setItem('unolingo.area', area)
  } catch {
    /* private mode */
  }
}
