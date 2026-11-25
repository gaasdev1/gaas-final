const forbidden=()=>{throw Error('Network forbidden in motion fixtures');};
export const api={get:forbidden,post:forbidden,put:forbidden};
export const authSession={logout:forbidden};
