import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from threading import Lock

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(32)
    value = hashlib.scrypt(password.encode(), salt=salt, n=32768, r=8, p=1, maxmem=128*1024*1024, dklen=64)
    return f'scrypt$32768$8$1${salt.hex()}${value.hex()}'

def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm,n,r,p,salt,expected=encoded.split('$')
        if algorithm!='scrypt' or (int(n),int(r),int(p)) != (32768,8,1):
            return False
        actual=hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=int(n),r=int(r),p=int(p),maxmem=128*1024*1024,dklen=64)
        return hmac.compare_digest(actual,bytes.fromhex(expected))
    except (ValueError,TypeError):
        return False

def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

class RateLimiter:
    """Bounded single-process limiter. Deploy one worker or use a shared limiter."""
    def __init__(self):
        self.requests=defaultdict(deque)
        self.lock=Lock()

    def allow(self,key:str,limit=20,window=60):
        now=time.monotonic()
        with self.lock:
            if len(self.requests)>10000:
                self.requests={k:v for k,v in self.requests.items() if v and now-v[-1]<window}
                self.requests=defaultdict(deque,self.requests)
            values=self.requests[key]
            while values and now-values[0]>=window: values.popleft()
            if len(values)>=limit: return False
            values.append(now)
            return True
