import bcrypt from 'bcrypt';

const password = 'Password123!';
bcrypt.hash(password, 12).then(hash => {
  console.log(hash);
}).catch(err => {
  console.error('Error:', err);
});
