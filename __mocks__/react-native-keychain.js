let credentials = false;

module.exports = {
  getGenericPassword: jest.fn(async () => credentials),
  setGenericPassword: jest.fn(async (username, password) => {
    credentials = {username, password};
    return true;
  }),
  resetGenericPassword: jest.fn(async () => {
    credentials = false;
    return true;
  }),
  __reset: () => {
    credentials = false;
  },
};
