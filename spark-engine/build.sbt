ThisBuild / scalaVersion := "2.13.15"
ThisBuild / organization := "com.civicpulse"
ThisBuild / version := "1.0.0"

val SparkVersion = "3.5.3"

lazy val root = (project in file("."))
  .settings(
    name := "civicpulse-spark-engine",
    libraryDependencies ++= Seq(
      "org.apache.spark" %% "spark-core"  % SparkVersion,
      "org.apache.spark" %% "spark-sql"   % SparkVersion,
      "org.apache.spark" %% "spark-mllib" % SparkVersion,
      "org.postgresql"   %  "postgresql"  % "42.7.4",
      "org.scalatest"    %% "scalatest"   % "3.2.19" % Test
    ),
    Test / fork := true,
    Compile / run / fork := true,
    javaOptions ++= Seq(
      "--add-opens=java.base/java.lang=ALL-UNNAMED",
      "--add-opens=java.base/java.lang.invoke=ALL-UNNAMED",
      "--add-opens=java.base/java.lang.reflect=ALL-UNNAMED",
      "--add-opens=java.base/java.io=ALL-UNNAMED",
      "--add-opens=java.base/java.net=ALL-UNNAMED",
      "--add-opens=java.base/java.nio=ALL-UNNAMED",
      "--add-opens=java.base/java.util=ALL-UNNAMED",
      "--add-opens=java.base/java.util.concurrent=ALL-UNNAMED",
      "--add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED",
      "--add-opens=java.base/sun.nio.ch=ALL-UNNAMED",
      "--add-opens=java.base/sun.nio.cs=ALL-UNNAMED",
      "--add-opens=java.base/sun.security.action=ALL-UNNAMED",
      "--add-opens=java.base/sun.util.calendar=ALL-UNNAMED",
      "-Xmx2g"
    ),
    assembly / assemblyMergeStrategy := {
      case PathList("META-INF", "MANIFEST.MF") => MergeStrategy.discard
      case PathList("META-INF", xs @ _*) if xs.lastOption.exists(_.endsWith(".SF")) => MergeStrategy.discard
      case PathList("META-INF", xs @ _*) if xs.lastOption.exists(_.endsWith(".DSA")) => MergeStrategy.discard
      case PathList("META-INF", xs @ _*) if xs.lastOption.exists(_.endsWith(".RSA")) => MergeStrategy.discard
      case PathList("META-INF", "services", _*) => MergeStrategy.concat
      case PathList("reference.conf") => MergeStrategy.concat
      case _ => MergeStrategy.first
    }
  )
