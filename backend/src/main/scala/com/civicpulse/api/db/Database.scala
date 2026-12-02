package com.civicpulse.api.db

import cats.effect.{IO, Resource}
import com.civicpulse.api.config.AppConfig
import com.zaxxer.hikari.{HikariConfig, HikariDataSource}
import doobie.hikari.HikariTransactor
import doobie.util.ExecutionContexts

object Database {
  def transactor(cfg: AppConfig): Resource[IO, HikariTransactor[IO]] =
    for {
      ce <- ExecutionContexts.fixedThreadPool[IO](16)
      xa <- Resource.make(IO.delay {
        val hc = new HikariConfig()
        hc.setDriverClassName("org.postgresql.Driver")
        hc.setJdbcUrl(cfg.databaseUrl)
        hc.setUsername(cfg.dbUser)
        hc.setPassword(cfg.dbPassword)
        hc.setMaximumPoolSize(16)
        hc.setMinimumIdle(2)
        hc.setConnectionTimeout(10000L)
        hc.setIdleTimeout(300000L)
        hc.setPoolName("CivicPulsePool")
        new HikariDataSource(hc)
      })(ds => IO.delay(ds.close())).map { ds =>
        HikariTransactor[IO](ds, ce)
      }
    } yield xa
}
