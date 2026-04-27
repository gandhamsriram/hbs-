import axios from 'axios';

async function seed() {
  try {
    const res1 = await axios.post('http://127.0.0.1:5000/api/auth/register', {
      userId: 'AP23110010083',
      name: 'Student Amarulu',
      email: 'student@srm.edu',
      password: 'Amarulu',
      role: 'student',
      dietaryPreference: 'Vegan',
      assignedBlock: 'Block B'
    });
    console.log("Student:", res1.data);
  } catch (err) {
    console.log("Student error:", err?.response?.data || err.message);
  }

  try {
    const res2 = await axios.post('http://127.0.0.1:5000/api/auth/register', {
        userId: 'admin', 
        name: 'System Admin', 
        email: 'admin@hbs.local', 
        password: 'admin', 
        role: 'admin'
    });
    console.log("Admin:", res2.data);
  } catch(err) {
    console.log("Admin error:", err?.response?.data || err.message);
  }
}

seed();
