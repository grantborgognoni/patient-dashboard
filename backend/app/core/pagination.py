import math

from pydantic import BaseModel, computed_field

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100
# Far past any real list. It keeps the SQL offset inside a 64-bit integer.
MAX_PAGE = 1_000_000


class Page[T](BaseModel):
    """The envelope a paginated list endpoint returns."""

    items: list[T]
    total: int
    page: int
    page_size: int

    @computed_field  # type: ignore[prop-decorator]
    @property
    def pages(self) -> int:
        return math.ceil(self.total / self.page_size) if self.total else 0
