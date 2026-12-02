const DEFAULT_PAGE_NUMBER = 1;
const DEFAULT_PAGE_LIMIT = 0;

function getPagination(req) {
  const page = Math.abs(req.query.page) || DEFAULT_PAGE_NUMBER;
  const limit = Math.abs(req.query.limit) || DEFAULT_PAGE_LIMIT;
  const skip = (page - 1) * limit;

  return {
    limit,
    skip,
  };
}

module.exports = {
  getPagination,
};
