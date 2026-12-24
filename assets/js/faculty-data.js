// faculty-data.js
// ---------------------------------------------
// Fill this file with your real data. Do not change the structure.
// Safe to edit and redeploy anytime.
// ---------------------------------------------

window.FACULTY_DATA = {
  jhs: {
    subjects: [
      { id: 'english',  name: 'English',            teachers: [], sections: {} },
      { id: 'filipino', name: 'Filipino',           teachers: [], sections: {} },
      { id: 'math',     name: 'Mathematics',        teachers: [], sections: {} },
      { id: 'science',  name: 'Science',            teachers: [], sections: {} },
      { id: 'ap',       name: 'Araling Panlipunan', teachers: [], sections: {} },
      {
        id: 'tle',
        name: 'TLE',
        teachers: [
          {
            name: 'Firstname Lastname',
            position: 'Teacher I',
            email: 'name@deped.gov.ph',
            advisory: '8-A',
            loads: ['TLE 7', 'TLE 8']
          }
        ],
        sections: {
          'Grade 7': ['7-A', '7-B'],
          'Grade 8': ['8-A', '8-B'],
          'Grade 9': ['9-A'],
          'Grade 10': ['10-A']
        }
      },
      { id: 'mapeh',    name: 'MAPEH',              teachers: [], sections: {} },
      { id: 'esp',      name: 'EsP',                teachers: [], sections: {} }
    ]
  },
  shs: {
    tracks: {
      acad: {
        key: 'acad',
        name: 'Academic Track',
        specs: {
          STEM:  { teachers: [], sections: {} },
          ABM:   { teachers: [], sections: {} },
          HUMSS: { teachers: [], sections: {} },
          GAS:   { teachers: [], sections: {} }
        }
      },
      tvl: {
        key: 'tvl',
        name: 'TVL Track',
        specs: {
          ICT: { teachers: [], sections: {} },
          HE:  { teachers: [], sections: {} }, // Home Economics
          IA:  { teachers: [], sections: {} }, // Industrial Arts
          'Agri-Fishery': { teachers: [], sections: {} }
        }
      },
      arts: {
        key: 'arts',
        name: 'Arts & Design',
        specs: {
          'Arts & Design Production': { teachers: [], sections: {} }
        }
      },
      sports: {
        key: 'sports',
        name: 'Sports',
        specs: {
          'Sports Coaching': { teachers: [], sections: {} },
          'Fitness': { teachers: [], sections: {} }
        }
      }
    }
  }
};