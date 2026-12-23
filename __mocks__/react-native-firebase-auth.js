const mockUser = {
  email: 'test@example.com',
  emailVerified: true,
  getIdToken: jest.fn(() => Promise.resolve('mock-id-token')),
  reload: jest.fn(() => Promise.resolve()),
  sendEmailVerification: jest.fn(() => Promise.resolve()),
};
const mockAuth = {currentUser: mockUser};

module.exports = {
  EmailAuthProvider: {credential: jest.fn(() => ({}))},
  createUserWithEmailAndPassword: jest.fn(() => Promise.resolve({user: mockUser})),
  getAuth: jest.fn(() => mockAuth),
  getIdToken: user => user.getIdToken(),
  reauthenticateWithCredential: jest.fn(() => Promise.resolve()),
  reload: user => user.reload(),
  sendEmailVerification: user => user.sendEmailVerification(),
  sendPasswordResetEmail: jest.fn(() => Promise.resolve()),
  signInWithEmailAndPassword: jest.fn(() => Promise.resolve({user: mockUser})),
  signOut: jest.fn(() => Promise.resolve()),
  updatePassword: jest.fn(() => Promise.resolve()),
};
