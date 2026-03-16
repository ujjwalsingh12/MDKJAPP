import os

class Config:
    DATABASE_URL_RAJSI = os.getenv('DATABASE_URL_RAJSI')
    DATABASE_URL_MDKJ  = os.getenv('DATABASE_URL_MDKJ')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SECRET_KEY = os.getenv("SECRET_KEY", "dev")
