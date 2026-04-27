const createUsers = async () => {
  try {
    const studentRes = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'AP23110010083',
        name: 'Student',
        email: 'ap23110010083@srm.edu',
        password: 'Amarulu',
        role: 'student',
        dietaryPreference: 'Vegan',
        assignedBlock: 'Block B'
      })
    });
    console.log("Student Creation Response:", await studentRes.json());

    const adminRes = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'admin',
        name: 'System Admin',
        email: 'admin@hbs.local',
        password: 'admin',
        role: 'admin'
      })
    });
    console.log("Admin Creation Response:", await adminRes.json());
  } catch (err) {
    console.error("Fetch Error:", err);
  }
};
createUsers();
