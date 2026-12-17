from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid')


class CatalogFilters(StrictModel):
    min_year: int | None = Field(default=None, ge=1900, le=2100)
    max_year: int | None = Field(default=None, ge=1900, le=2100)
    min_public_rating: float | None = Field(default=None, ge=0, le=10, multiple_of=.5, allow_inf_nan=False,strict=True)

    @model_validator(mode='after')
    def ordered_catalog_years(self):
        if self.min_year is not None and self.max_year is not None and self.min_year>self.max_year:
            raise ValueError('Invalid year range')
        return self


class DiscoveryIntent(CatalogFilters):
    catalog_filter_overrides: list[Literal['min_year','max_year','min_public_rating']] = Field(default_factory=list,max_length=3)
    category: Literal['movie', 'tv'] = 'movie'
    personalization: Literal['usual','explore','current_search'] = 'usual'
    override_blocked_genres: list[str] = Field(default_factory=list,max_length=20)
    moods: list[Literal['leggero', 'teso', 'emotivo', 'riflessivo', 'energico']] = Field(default_factory=list, max_length=4)
    genres: list[str] = Field(default_factory=list, max_length=12)
    exclude_genres: list[str] = Field(default_factory=list, max_length=12)
    platform_ids: list[UUID] = Field(default_factory=list, max_length=20)
    platform_required: bool = False
    availability_modes: list[Literal['flatrate', 'free', 'ads', 'rent', 'buy']] = Field(default_factory=lambda: ['flatrate'], min_length=1, max_length=5)
    max_minutes: int | None = Field(default=None, ge=5, le=360)
    languages: list[str] = Field(default_factory=list, max_length=10)
    popularity: Literal['any', 'less_known', 'popular'] = 'any'
    excluded_content_ids: list[UUID] = Field(default_factory=list, max_length=200)
    # Server-managed, temporary search exclusions. Never durable taste signals.
    rejected_proposal_ids: list[UUID] = Field(default_factory=list, max_length=200)

    @model_validator(mode='after')
    def valid_ranges(self):
        if self.min_year and self.max_year and self.min_year > self.max_year:
            raise ValueError('Invalid year range')
        if self.platform_required and not self.platform_ids:
            raise ValueError('Choose a verified platform or remove the platform requirement')
        if any(not value.isalpha() or len(value) not in (2, 3) for value in self.languages):
            raise ValueError('Invalid language code')
        return self


class DurablePreferences(CatalogFilters):
    blocked_genres: list[str] = Field(default_factory=list,max_length=20)
    favorite_genres: list[str] = Field(default_factory=list, max_length=20)
    avoid_genres: list[str] = Field(default_factory=list, max_length=20)
    categories: list[Literal['movie', 'tv']] = Field(default_factory=lambda: ['movie', 'tv'], min_length=1, max_length=2)
    platform_ids: list[UUID] = Field(default_factory=list, max_length=20)

    @model_validator(mode='after')
    def exclusive_genres(self, info:ValidationInfo):
        stored=bool(info.context and info.context.get('read_stored_preferences'))
        if not stored and set(g.casefold() for g in self.favorite_genres)&set(g.casefold() for g in self.avoid_genres):
            raise ValueError('A genre cannot be both preferred and avoided')
        return self

    @classmethod
    def from_storage(cls, value):
        return cls.model_validate(value, context={'read_stored_preferences':True})


class IntentUpdate(StrictModel):
    refresh: bool = False
    auto_expand_genres: bool = False
    version: int = Field(ge=0)
    intent: DiscoveryIntent


class SearchReset(IntentUpdate):
    start_with_criteria: bool = False


class ChatRequest(StrictModel):
    request_id: UUID | None = None
    version: int = Field(ge=0)
    message: str = Field(min_length=1, max_length=2000)
    selected_content_id: UUID | None = None
    proposed_content_ids: list[UUID] = Field(default_factory=list, max_length=5)
    focus: Literal['auto','title','independent'] | None = None
    resolve_focus_request_id: UUID | None = None


class CatalogLookup(StrictModel):
    category: Literal['movie','tv'] | None = None
    year: int | None = Field(default=None,ge=1900,le=2100)
    action: Literal['titles','candidates']
    query: str = Field(min_length=1,max_length=100)
    intent: DiscoveryIntent | None = None


class ChatOperation(StrictModel):
    operation: Literal['clarify', 'inform', 'update_intent', 'propose_preference','decline_preference','lookup','more']
    assistant_message: str = Field(min_length=1, max_length=1800)
    intent: DiscoveryIntent | None = None
    preference_proposal: DurablePreferences | None = None
    lookup: CatalogLookup | None = None
    exception_genres: list[str] = Field(default_factory=list,max_length=20)

    @model_validator(mode='after')
    def operation_payload(self):
        if self.exception_genres and self.operation!='clarify':raise ValueError('Exceptions may only be proposed as clarification')
        if (self.operation=='lookup') != (self.lookup is not None):raise ValueError('Lookup payload required only for lookup')
        if self.operation == 'update_intent' and self.intent is None:
            raise ValueError('Intent required')
        if self.operation not in ('update_intent','lookup') and self.intent is not None:
            raise ValueError('Informational replies cannot change intent')
        if (self.operation == 'propose_preference') != (self.preference_proposal is not None):
            raise ValueError('Explicit preference proposal required')
        return self
